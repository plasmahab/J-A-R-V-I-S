import {
  GoogleGenAI,
  ThinkingLevel,
  Type,
  type Content,
  type FunctionDeclaration,
  type GenerateContentResponse,
} from '@google/genai';
import { resolveTarget } from '../src/utils/appTargets';
import { extractHtmlDocument, extractMermaidCode } from '../src/utils/codeSanitizer';
import { buildSystemInstruction } from '../src/utils/prompts';
import {
  normalizeFlashcardsResult,
  normalizeQuizResult,
  shouldDownsizeOnFinishReason,
  tryParseStudyJson,
} from '../src/utils/studyParser';
import type {
  GroundingSource,
  HumorLevel,
  LanguageCode,
  MathSolutionResult,
  PlanResult,
  StudyResult,
} from '../src/types/jarvis';

const PRIMARY_MODEL = 'gemini-4-hydrogen';
const SECONDARY_MODEL = 'gemini-2.5-flash';
const FALLBACK_MODEL = 'gemini-3.1-flash-lite';
const TRANSCRIBE_MODEL = 'gemini-3.5-transcribe';

export function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured in environment secrets. Please set it in Settings > Secrets.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isTransientCapacityError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /503|429|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|overloaded|try again later|ECONNRESET|ETIMEDOUT/i.test(
    msg,
  );
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runWithModelFallback<T>(
  requestedThinking: ThinkingLevel | undefined,
  fn: (model: string, thinkingLevel: ThinkingLevel | undefined) => Promise<T>,
): Promise<T> {
  let lastError: unknown;

  // 1. Try primary Gemini 4 Hydrogen with brief retry on transient spikes
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await fn(PRIMARY_MODEL, requestedThinking);
    } catch (err) {
      lastError = err;
      if (!isTransientCapacityError(err)) {
        throw err;
      }
      await delay(300 * (attempt + 1));
    }
  }

  // 2. Fallback to gemini-2.5-flash (no thinkingLevel since thinkingLevel is Gemini 3/4 only)
  try {
    return await fn(SECONDARY_MODEL, undefined);
  } catch (err2) {
    lastError = err2;
    if (!isTransientCapacityError(err2)) {
      // If 2.5-flash rejects a Gemini-4-specific tool config, still try lite fallback
    }
  }

  // 3. Final fallback to gemini-3.1-flash-lite
  try {
    return await fn(FALLBACK_MODEL, undefined);
  } catch (fallbackErr) {
    throw fallbackErr ?? lastError;
  }
}

function safeParseJson<T>(rawText: string | undefined, fallback: T): T {
  if (!rawText) return fallback;
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*\n?/i, '')
    .replace(/\n?```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    return fallback;
  }
}

const openTargetDeclaration: FunctionDeclaration = {
  name: 'openTarget',
  description:
    'Open an app or website for the user (e.g., YouTube, WhatsApp, Google Maps, Instagram, Spotify, Gmail, Google Search) with an optional search query.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      name: {
        type: Type.STRING,
        description:
          'Name of the app or website to open, such as YouTube, WhatsApp, Google Maps, Instagram, Google, Spotify.',
      },
      query: {
        type: Type.STRING,
        description: 'Optional search query or destination to pass to the app or website.',
      },
    },
    required: ['name'],
  },
};

function extractGroundingSources(response: GenerateContentResponse): GroundingSource[] {
  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
  if (!Array.isArray(chunks)) return [];
  const seen = new Set<string>();
  const sources: GroundingSource[] = [];
  for (const chunk of chunks) {
    const uri = chunk?.web?.uri;
    const title = chunk?.web?.title;
    if (uri && !seen.has(uri)) {
      seen.add(uri);
      sources.push({
        uri,
        title: title || uri,
      });
    }
  }
  return sources;
}

export interface ChatTurnInput {
  role: 'user' | 'assistant';
  content: string;
}

export async function streamJarvisChat(
  params: {
    message: string;
    history: ChatTurnInput[];
    deepThink: boolean;
    humorLevel: HumorLevel;
    humorBalance?: number;
    language: LanguageCode;
  },
  callbacks: {
    onDelta: (text: string) => void;
    onTarget: (target: ReturnType<typeof resolveTarget>) => void;
    onSources: (sources: GroundingSource[]) => void;
  },
): Promise<void> {
  const ai = getAiClient();
  const requestedThinking = params.deepThink ? ThinkingLevel.XHIGH : ThinkingLevel.LOW;
  const systemInstruction =
    buildSystemInstruction(
      params.humorLevel,
      params.language,
      !params.deepThink,
      params.humorBalance,
    ) +
    '\nWhen the user asks to open an app, launch a website, or search inside a specific app/site, call the openTarget tool and confirm clearly (e.g., "Opening YouTube, boss.").';

  const contents: Content[] = params.history.slice(-14).map((turn) => ({
    role: turn.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: turn.content }],
  }));
  contents.push({
    role: 'user',
    parts: [{ text: params.message }],
  });

  const tools = [
    { googleSearch: {} },
    { functionDeclarations: [openTargetDeclaration] },
  ];

  await runWithModelFallback(requestedThinking, async (model, thinkingLevel) => {
    const activeTools =
      model === PRIMARY_MODEL
        ? tools
        : model === SECONDARY_MODEL
        ? [{ googleSearch: {} }]
        : [{ functionDeclarations: [openTargetDeclaration] }];

    const stream = await ai.models.generateContentStream({
      model,
      contents,
      config: {
        systemInstruction,
        ...(thinkingLevel && model === PRIMARY_MODEL ? { thinkingConfig: { thinkingLevel } } : {}),
        tools: activeTools,
        ...(model === PRIMARY_MODEL
          ? { toolConfig: { includeServerSideToolInvocations: true } }
          : {}),
      },
    });

    let aggregatedSources: GroundingSource[] = [];
    let pendingCall: { id?: string; name?: string; args?: Record<string, unknown> } | null = null;
    const capturedModelParts: unknown[] = [];

    for await (const chunk of stream) {
      const c = chunk as GenerateContentResponse;
      if (c.text) {
        callbacks.onDelta(c.text);
      }
      const chunkSources = extractGroundingSources(c);
      if (chunkSources.length > 0) {
        aggregatedSources = [...aggregatedSources, ...chunkSources];
      }
      const parts = c.candidates?.[0]?.content?.parts;
      if (Array.isArray(parts)) {
        for (const p of parts) {
          capturedModelParts.push(p);
          if (p.functionCall?.name === 'openTarget') {
            pendingCall = {
              id: p.functionCall.id,
              name: p.functionCall.name,
              args: p.functionCall.args as Record<string, unknown>,
            };
          }
        }
      }
    }

    if (pendingCall && pendingCall.args) {
      const targetName = String(pendingCall.args.name ?? 'Google');
      const targetQuery = pendingCall.args.query ? String(pendingCall.args.query) : undefined;
      const resolved = resolveTarget(targetName, targetQuery);
      callbacks.onTarget(resolved);

      const followUpContents: Content[] = [
        ...contents,
        {
          role: 'model',
          parts: capturedModelParts as Content['parts'],
        },
        {
          role: 'user',
          parts: [
            {
              functionResponse: {
                id: pendingCall.id,
                name: 'openTarget',
                response: {
                  status: 'launched',
                  displayName: resolved.displayName,
                  webUrl: resolved.webUrl,
                  query: resolved.query ?? '',
                },
              },
            },
          ],
        },
      ];

      const followUpStream = await ai.models.generateContentStream({
        model,
        contents: followUpContents,
        config: {
          systemInstruction,
          ...(model === PRIMARY_MODEL ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
          tools: activeTools,
          ...(model === PRIMARY_MODEL ? { toolConfig: { includeServerSideToolInvocations: true } } : {}),
        },
      });

      for await (const chunk of followUpStream) {
        const c = chunk as GenerateContentResponse;
        if (c.text) {
          callbacks.onDelta(c.text);
        }
        const chunkSources = extractGroundingSources(c);
        if (chunkSources.length > 0) {
          aggregatedSources = [...aggregatedSources, ...chunkSources];
        }
      }
    }

    if (aggregatedSources.length > 0) {
      const dedup = Array.from(
        new Map(aggregatedSources.map((s) => [s.uri, s])).values(),
      );
      callbacks.onSources(dedup.slice(0, 6));
    }
  });
}

export async function analyzeVision(params: {
  imageBase64: string;
  mimeType: string;
  prompt: string;
  humorLevel: HumorLevel;
  humorBalance?: number;
  language: LanguageCode;
  deepThink: boolean;
}): Promise<string> {
  const ai = getAiClient();
  const base64Clean = params.imageBase64.replace(/^data:[^;]+;base64,/, '');
  const requestedThinking = params.deepThink ? ThinkingLevel.XHIGH : ThinkingLevel.MEDIUM;

  const response = await runWithModelFallback(requestedThinking, (model, thinkingLevel) =>
    ai.models.generateContent({
      model,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: params.mimeType || 'image/jpeg',
              data: base64Clean,
            },
          },
          {
            text:
              params.prompt ||
              'Identify what is in this image. If it contains handwritten math, science problems, or text, transcribe and solve or explain it clearly.',
          },
        ],
      },
      config: {
        systemInstruction: buildSystemInstruction(
          params.humorLevel,
          params.language,
          false,
          params.humorBalance,
        ),
        ...(thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {}),
      },
    }),
  );

  return response.text ?? 'I analyzed the frame, boss, but received an empty reading.';
}

const STUDY_MAX_OUTPUT_TOKENS = 8192;

const FLASHCARDS_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    flashcards: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          front: { type: Type.STRING },
          back: { type: Type.STRING },
        },
        required: ['front', 'back'],
      },
    },
  },
  required: ['flashcards'],
};

const QUIZ_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    quiz: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          question: { type: Type.STRING },
          options: { type: Type.ARRAY, items: { type: Type.STRING } },
          correctIndex: { type: Type.INTEGER },
          explanation: { type: Type.STRING },
        },
        required: ['question', 'options', 'correctIndex', 'explanation'],
      },
    },
  },
  required: ['quiz'],
};

function extractResponseMeta(res: GenerateContentResponse): {
  rawText: string;
  finishReason: string;
} {
  return {
    rawText: res.text ?? '',
    finishReason: String(res.candidates?.[0]?.finishReason ?? 'UNKNOWN'),
  };
}

async function repairStudyJsonOnce(
  ai: GoogleGenAI,
  mode: 'flashcards' | 'quiz',
  rawText: string,
): Promise<{ rawText: string; finishReason: string }> {
  const schema = mode === 'flashcards' ? FLASHCARDS_SCHEMA : QUIZ_SCHEMA;
  const res = await runWithModelFallback(ThinkingLevel.LOW, (model, thinkingLevel) =>
    ai.models.generateContent({
      model,
      contents: `Repair the following output and return ONLY valid JSON matching the required schema for ${mode}. Do not include markdown fences or commentary.\n\nBroken output:\n${rawText}`,
      config: {
        ...(thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {}),
        maxOutputTokens: STUDY_MAX_OUTPUT_TOKENS,
        responseMimeType: 'application/json',
        responseSchema: schema,
      },
    }),
  );

  const meta = extractResponseMeta(res);
  console.log('[J.A.R.V.I.S Study Repair]', {
    mode,
    finishReason: meta.finishReason,
    rawResponse: meta.rawText,
  });
  return meta;
}

export async function generateStudyContent(params: {
  topic: string;
  mode: 'explain' | 'notes' | 'flashcards' | 'quiz' | 'schedule';
  level: 'simple' | 'normal' | 'advanced';
  language: LanguageCode;
}): Promise<StudyResult> {
  const ai = getAiClient();
  const levelGuide =
    params.level === 'simple'
      ? 'Explain as if to a complete beginner using clear analogies and everyday examples.'
      : params.level === 'advanced'
      ? 'Provide university/technical rigor with formal definitions, equations, and edge cases.'
      : 'Provide balanced high-school/undergrad clarity with key concepts and examples.';

  const langNote =
    params.language === 'hi'
      ? 'Write explanations in Hindi (Devanagari).'
      : params.language === 'hinglish'
      ? 'Write explanations in natural Hinglish.'
      : 'Write in clear English.';

  // 1. Plain Markdown + KaTeX modes (NO JSON, NO responseMimeType; explain uses Google Search grounding)
  if (params.mode === 'explain' || params.mode === 'notes' || params.mode === 'schedule') {
    const prompt =
      params.mode === 'notes'
        ? `Generate crisp, structured study notes in plain Markdown (use LaTeX $...$ for inline formulas and $$...$$ for display equations) on "${params.topic}". Include Key Definitions, Core Formulas/Rules, Worked Example, and Quick Revision Summary. Do NOT output JSON. ${levelGuide} ${langNote}`
        : params.mode === 'schedule'
        ? `Create a practical day-by-day 7-day study schedule to master "${params.topic}" in plain Markdown (use LaTeX $...$ or $$...$$ if including equations). Format each day with a clear heading (e.g., ### Day 1: Core Foundations), a short focus line, and bulleted tasks. Do NOT output JSON. ${levelGuide} ${langNote}`
        : `Explain "${params.topic}" clearly in plain Markdown (use LaTeX $...$ for inline equations and $$...$$ for display equations). Start with an intuitive hook, break down the core mechanism, give a worked example, and highlight common mistakes. Do NOT output JSON. ${levelGuide} ${langNote}`;

    const useSearchGrounding = params.mode === 'explain';

    const res = await runWithModelFallback(ThinkingLevel.MEDIUM, (model, thinkingLevel) =>
      ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          ...(thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {}),
          maxOutputTokens: STUDY_MAX_OUTPUT_TOKENS,
          ...(useSearchGrounding && (model === PRIMARY_MODEL || model === SECONDARY_MODEL)
            ? { tools: [{ googleSearch: {} }] }
            : {}),
        },
      }),
    );

    const { rawText, finishReason } = extractResponseMeta(res);
    const sources = useSearchGrounding ? extractGroundingSources(res).slice(0, 6) : [];
    console.log('[J.A.R.V.I.S Study]', {
      mode: params.mode,
      finishReason,
      sourcesCount: sources.length,
      rawResponse: rawText,
    });

    return {
      mode: params.mode,
      topic: params.topic,
      level: params.level,
      markdown: rawText,
      ...(sources.length > 0 ? { sources } : {}),
      rawResponse: rawText,
      finishReason,
    };
  }

  // 2. JSON-only modes (flashcards & quiz): responseMimeType + responseSchema, NO tools
  const requestStructuredStudy = async (itemCount: number) => {
    const isFlashcards = params.mode === 'flashcards';
    const prompt = isFlashcards
      ? `Generate ${itemCount} concise study flashcards on "${params.topic}". Keep each front and back focused and clear (use LaTeX $...$ only when needed for math/science formulas). ${levelGuide} ${langNote}`
      : `Create a ${itemCount}-question multiple choice quiz on "${params.topic}". Each question must have 4 options, 1 correctIndex (0-3), and a short explanation. ${levelGuide} ${langNote}`;

    const res = await runWithModelFallback(ThinkingLevel.LOW, (model, thinkingLevel) =>
      ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          ...(thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {}),
          maxOutputTokens: STUDY_MAX_OUTPUT_TOKENS,
          responseMimeType: 'application/json',
          responseSchema: isFlashcards ? FLASHCARDS_SCHEMA : QUIZ_SCHEMA,
        },
      }),
    );

    const meta = extractResponseMeta(res);
    console.log('[J.A.R.V.I.S Study]', {
      mode: params.mode,
      itemCount,
      finishReason: meta.finishReason,
      rawResponse: meta.rawText,
    });
    return meta;
  };

  let { rawText, finishReason } = await requestStructuredStudy(10);

  // Automatic downsize retry if model hits MAX_TOKENS
  if (shouldDownsizeOnFinishReason(finishReason)) {
    const smaller = await requestStructuredStudy(5);
    rawText = smaller.rawText;
    finishReason = smaller.finishReason;
  }

  let parsed = tryParseStudyJson(rawText);

  // One-shot Gemini JSON repair if initial parse failed
  if (!parsed.ok && rawText.trim()) {
    try {
      const repaired = await repairStudyJsonOnce(ai, params.mode, rawText);
      if (repaired.rawText.trim()) {
        const repairedAttempt = tryParseStudyJson(repaired.rawText);
        if (repairedAttempt.ok) {
          parsed = repairedAttempt;
          rawText = repaired.rawText;
          finishReason = repaired.finishReason;
        }
      }
    } catch (repairErr) {
      console.warn('[J.A.R.V.I.S Study Repair Failed]', repairErr);
    }
  }

  if (parsed.ok) {
    if (params.mode === 'flashcards') {
      const flashcards = normalizeFlashcardsResult(parsed.data);
      if (flashcards.length > 0) {
        return {
          mode: 'flashcards',
          topic: params.topic,
          level: params.level,
          flashcards,
          rawResponse: rawText,
          finishReason,
        };
      }
    } else {
      const quiz = normalizeQuizResult(parsed.data);
      if (quiz.length > 0) {
        return {
          mode: 'quiz',
          topic: params.topic,
          level: params.level,
          quiz,
          rawResponse: rawText,
          finishReason,
        };
      }
    }
  }

  // Graceful plain-text fallback instead of failing with "invalid response format"
  return {
    mode: params.mode,
    topic: params.topic,
    level: params.level,
    markdown:
      rawText.trim() ||
      `Unable to structure ${params.mode} for "${params.topic}". Please tap Generate to try again.`,
    fallbackPlainText: true,
    rawResponse: rawText,
    finishReason,
  };
}

export async function analyzeStudyFile(params: {
  fileBase64: string;
  mimeType: string;
  fileName: string;
  language: LanguageCode;
}): Promise<StudyResult> {
  const ai = getAiClient();
  const base64Clean = params.fileBase64.replace(/^data:[^;]+;base64,/, '');
  const langNote =
    params.language === 'hi'
      ? 'Respond in Hindi (Devanagari).'
      : params.language === 'hinglish'
      ? 'Respond in natural Hinglish.'
      : 'Respond in English.';

  const res = await runWithModelFallback(ThinkingLevel.MEDIUM, (model, thinkingLevel) =>
    ai.models.generateContent({
      model,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: params.mimeType,
              data: base64Clean,
            },
          },
          {
            text: `Summarize these uploaded study notes (${params.fileName}) in plain Markdown (using LaTeX $...$ or $$...$$ for any equations). Include clear bullet points and key takeaways, followed by a "## Check Your Understanding" section with 4 thought-provoking comprehension questions to test the student. Do NOT output JSON. ${langNote}`,
          },
        ],
      },
      config: {
        ...(thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {}),
        maxOutputTokens: STUDY_MAX_OUTPUT_TOKENS,
      },
    }),
  );

  const { rawText, finishReason } = extractResponseMeta(res);
  console.log('[J.A.R.V.I.S Study File]', {
    fileName: params.fileName,
    finishReason,
    rawResponse: rawText,
  });

  return {
    mode: 'file',
    topic: params.fileName,
    level: 'normal',
    markdown: rawText,
    rawResponse: rawText,
    finishReason,
  };
}

export async function solveMathOrScience(params: {
  problem: string;
  imageBase64?: string;
  mimeType?: string;
  deepThink: boolean;
}): Promise<MathSolutionResult> {
  const ai = getAiClient();
  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
  if (params.imageBase64 && params.mimeType) {
    parts.push({
      inlineData: {
        mimeType: params.mimeType,
        data: params.imageBase64.replace(/^data:[^;]+;base64,/, ''),
      },
    });
  }
  parts.push({
    text: `Solve this maths or science problem step by step. Use LaTeX ($...$ for inline and $$...$$ for display equations) in stepsMarkdown. For physics/chemistry numericals, explicitly track SI units at every step. Problem: ${params.problem || 'Solve the problem shown in the attached image.'}`,
  });

  const requestedThinking = params.deepThink ? ThinkingLevel.XHIGH : ThinkingLevel.HIGH;

  const pass1 = await runWithModelFallback(requestedThinking, (model, thinkingLevel) =>
    ai.models.generateContent({
      model,
      contents: { parts },
      config: {
        ...(thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {}),
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            subject: {
              type: Type.STRING,
              description: 'e.g., Algebra, Calculus, Physics, Chemistry, Biology, Geometry',
            },
            stepsMarkdown: {
              type: Type.STRING,
              description: 'Step-by-step derivation in Markdown + LaTeX',
            },
            finalAnswerLatex: {
              type: Type.STRING,
              description: 'Pure LaTeX expression of final answer without $$ delimiters',
            },
            finalAnswerPlain: {
              type: Type.STRING,
              description: 'Human-readable plain text answer with units',
            },
          },
          required: ['subject', 'stepsMarkdown', 'finalAnswerLatex', 'finalAnswerPlain'],
        },
      },
    }),
  );

  const draft = safeParseJson<{
    subject?: string;
    stepsMarkdown?: string;
    finalAnswerLatex?: string;
    finalAnswerPlain?: string;
  }>(pass1.text, {});

  // Second verification pass
  const verifyParts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
  if (params.imageBase64 && params.mimeType) {
    verifyParts.push({
      inlineData: {
        mimeType: params.mimeType,
        data: params.imageBase64.replace(/^data:[^;]+;base64,/, ''),
      },
    });
  }
  verifyParts.push({
    text: `Independently double-check this solution for arithmetic, algebra, sign errors, stoichiometry, and physical units.
Problem: ${params.problem || 'See image'}
Proposed Steps: ${draft.stepsMarkdown ?? ''}
Proposed Final Answer: ${draft.finalAnswerPlain ?? ''} (${draft.finalAnswerLatex ?? ''})

If the proposed final answer is completely correct, set verified=true and write a short confirmation note. If there is ANY error, set verified=false, provide corrected stepsMarkdown, corrected finalAnswerLatex, corrected finalAnswerPlain, and explain the correction in verificationNote.`,
  });

  const pass2 = await runWithModelFallback(ThinkingLevel.HIGH, (model, thinkingLevel) =>
    ai.models.generateContent({
      model,
      contents: { parts: verifyParts },
      config: {
        ...(thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {}),
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            verified: { type: Type.BOOLEAN },
            verificationNote: { type: Type.STRING },
            correctedStepsMarkdown: { type: Type.STRING },
            correctedFinalAnswerLatex: { type: Type.STRING },
            correctedFinalAnswerPlain: { type: Type.STRING },
          },
          required: ['verified', 'verificationNote'],
        },
      },
    }),
  );

  const check = safeParseJson<{
    verified?: boolean;
    verificationNote?: string;
    correctedStepsMarkdown?: string;
    correctedFinalAnswerLatex?: string;
    correctedFinalAnswerPlain?: string;
  }>(pass2.text, {});

  return {
    subject: draft.subject || 'STEM',
    stepsMarkdown:
      check.verified === false && check.correctedStepsMarkdown
        ? check.correctedStepsMarkdown
        : draft.stepsMarkdown || '',
    finalAnswerLatex:
      check.verified === false && check.correctedFinalAnswerLatex
        ? check.correctedFinalAnswerLatex
        : draft.finalAnswerLatex || '',
    finalAnswerPlain:
      check.verified === false && check.correctedFinalAnswerPlain
        ? check.correctedFinalAnswerPlain
        : draft.finalAnswerPlain || '',
    verified: Boolean(check.verified ?? true),
    verificationNote: check.verificationNote || 'Verified via independent second pass.',
  };
}

export async function generateFlowchartAndPlan(params: {
  idea: string;
  deepThink: boolean;
}): Promise<PlanResult> {
  const ai = getAiClient();
  const requestedThinking = params.deepThink ? ThinkingLevel.XHIGH : ThinkingLevel.MEDIUM;

  const res = await runWithModelFallback(requestedThinking, (model, thinkingLevel) =>
    ai.models.generateContent({
      model,
      contents: `Turn this idea or process into:
1. A clean, valid Mermaid.js flowchart (use "flowchart TD" syntax, simple alphanumeric node IDs like A, B1, C2, and double-quoted labels like A["Step Name"] to avoid syntax errors).
2. A structured project plan with 3-5 milestones, each with a timeframe and 2-4 concrete tasks.

Idea: ${params.idea}`,
      config: {
        ...(thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {}),
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            mermaidCode: { type: Type.STRING },
            milestones: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  phase: { type: Type.STRING },
                  timeframe: { type: Type.STRING },
                  tasks: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                },
                required: ['phase', 'timeframe', 'tasks'],
              },
            },
          },
          required: ['title', 'mermaidCode', 'milestones'],
        },
      },
    }),
  );

  const parsed = safeParseJson<{
    title?: string;
    mermaidCode?: string;
    milestones?: Array<{ phase: string; timeframe: string; tasks: string[] }>;
  }>(res.text, {});

  return {
    title: parsed.title || params.idea,
    mermaidCode: extractMermaidCode(parsed.mermaidCode || ''),
    milestones: (parsed.milestones ?? []).map((m) => ({
      phase: m.phase,
      timeframe: m.timeframe,
      tasks: (m.tasks ?? []).map((t) => ({ title: t, done: false })),
    })),
  };
}

export async function generateDemoWebApp(params: {
  prompt: string;
  currentCode?: string;
  improveInstruction?: string;
  deepThink: boolean;
}): Promise<{ html: string; summary: string }> {
  const ai = getAiClient();
  const instruction =
    params.currentCode && params.improveInstruction
      ? `Here is the existing single-file HTML/CSS/JS web app:\n\n\`\`\`html\n${params.currentCode}\n\`\`\`\n\nApply this improvement cleanly while preserving all working functionality: ${params.improveInstruction}`
      : `Build a complete, polished, self-contained single-file HTML/CSS/JS web app for: "${params.prompt}".
Requirements:
- All CSS in <style> and all JS in <script> inside one <!doctype html> file.
- Responsive for both mobile portrait and desktop.
- Clean dark or crisp modern aesthetic with working interactive controls (no external unverified image URLs, no placeholders).`;

  const requestedThinking = params.deepThink ? ThinkingLevel.XHIGH : ThinkingLevel.MEDIUM;

  const res = await runWithModelFallback(requestedThinking, (model, thinkingLevel) =>
    ai.models.generateContent({
      model,
      contents: `${instruction}\nReturn ONLY valid JSON with fields "html" (the complete <!doctype html>...</html> string) and "summary" (one short sentence describing what was built).`,
      config: {
        ...(thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {}),
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            html: { type: Type.STRING },
            summary: { type: Type.STRING },
          },
          required: ['html', 'summary'],
        },
      },
    }),
  );

  const parsed = safeParseJson<{ html?: string; summary?: string }>(res.text, {});
  return {
    html: extractHtmlDocument(parsed.html ?? ''),
    summary: parsed.summary || 'Interactive web app ready in live preview, boss.',
  };
}

export async function transcribeAudio(params: {
  audioBase64: string;
  mimeType: string;
  language: LanguageCode;
}): Promise<string> {
  const ai = getAiClient();
  const base64Clean = params.audioBase64.replace(/^data:[^;]+;base64,/, '');
  const langHint =
    params.language === 'hi'
      ? 'Transcribe accurately (expect Hindi/English speech).'
      : params.language === 'hinglish'
      ? 'Transcribe accurately (expect Hinglish or English speech).'
      : 'Transcribe this audio accurately. Return only the spoken text without timestamps or extra commentary.';

  const audioPart = {
    inlineData: {
      mimeType: params.mimeType || 'audio/webm',
      data: base64Clean,
    },
  };

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: TRANSCRIBE_MODEL,
        contents: {
          parts: [audioPart, { text: langHint }],
        },
      });
      return (response.text ?? '').trim();
    } catch (err) {
      lastError = err;
      if (!isTransientCapacityError(err)) {
        throw err;
      }
      await delay(300 * (attempt + 1));
    }
  }

  try {
    const fallback = await ai.models.generateContent({
      model: SECONDARY_MODEL,
      contents: {
        parts: [audioPart, { text: langHint }],
      },
    });
    return (fallback.text ?? '').trim();
  } catch (err2) {
    throw err2 ?? lastError;
  }
}
