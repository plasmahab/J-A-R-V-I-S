import type {
  GroundingSource,
  HumorLevel,
  LanguageCode,
  MathSolutionResult,
  PlanResult,
  StudyResult,
  TargetActionResult,
} from '../types/jarvis';

export async function streamChatMessage(
  payload: {
    message: string;
    history: Array<{ role: 'user' | 'assistant'; content: string }>;
    deepThink: boolean;
    humorLevel: HumorLevel;
    humorBalance?: number;
    language: LanguageCode;
  },
  handlers: {
    onDelta: (text: string) => void;
    onTarget: (target: TargetActionResult) => void;
    onSources: (sources: GroundingSource[]) => void;
    onDone: () => void;
    onError: (message: string) => void;
  },
  signal?: AbortSignal,
): Promise<void> {
  const response = await fetch('/api/chat/stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });

  if (!response.ok || !response.body) {
    const text = await response.text().catch(() => '');
    throw new Error(text || `Request failed with status ${response.status}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const events = buffer.split('\n\n');
    buffer = events.pop() ?? '';

    for (const rawEvent of events) {
      const line = rawEvent
        .split('\n')
        .find((l) => l.startsWith('data:'));
      if (!line) continue;
      const jsonStr = line.slice(5).trim();
      if (!jsonStr) continue;

      try {
        const evt = JSON.parse(jsonStr) as {
          type: string;
          text?: string;
          target?: TargetActionResult;
          sources?: GroundingSource[];
          message?: string;
        };

        if (evt.type === 'delta' && evt.text) {
          handlers.onDelta(evt.text);
        } else if (evt.type === 'target' && evt.target) {
          handlers.onTarget(evt.target);
        } else if (evt.type === 'sources' && evt.sources) {
          handlers.onSources(evt.sources);
        } else if (evt.type === 'error') {
          handlers.onError(evt.message || 'Unknown AI error');
          return;
        } else if (evt.type === 'done') {
          handlers.onDone();
          return;
        }
      } catch {
        // Ignore partial JSON lines
      }
    }
  }
  handlers.onDone();
}

export class StudyApiError extends Error {
  rawResponse?: string;
  finishReason?: string;
  status?: number;

  constructor(
    message: string,
    options?: { rawResponse?: string; finishReason?: string; status?: number },
  ) {
    super(message);
    this.name = 'StudyApiError';
    this.rawResponse = options?.rawResponse;
    this.finishReason = options?.finishReason;
    this.status = options?.status;
  }
}

async function parseJsonResponse<T>(res: Response, fallbackError: string): Promise<T> {
  const rawText = await res.text();
  let parsed: Record<string, unknown> = {};
  let jsonValid = false;
  try {
    parsed = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
    jsonValid = true;
  } catch {
    jsonValid = false;
  }

  if (!res.ok) {
    const message =
      typeof parsed.error === 'string' && parsed.error
        ? parsed.error
        : rawText.trim().slice(0, 400) || `${fallbackError} (HTTP ${res.status})`;
    const rawResponse =
      typeof parsed.rawResponse === 'string' ? parsed.rawResponse : rawText;
    const finishReason =
      typeof parsed.finishReason === 'string' ? parsed.finishReason : `HTTP_${res.status}`;
    throw new StudyApiError(message, {
      rawResponse,
      finishReason,
      status: res.status,
    });
  }

  if (!jsonValid) {
    throw new StudyApiError(
      rawText.trim() || `${fallbackError} (HTTP ${res.status})`,
      {
        rawResponse: rawText,
        finishReason: 'NON_JSON_HTTP_RESPONSE',
        status: res.status,
      },
    );
  }

  return parsed as T;
}

export async function analyzeImageVision(payload: {
  imageBase64: string;
  mimeType: string;
  prompt: string;
  humorLevel: HumorLevel;
  humorBalance?: number;
  language: LanguageCode;
  deepThink: boolean;
}): Promise<string> {
  const res = await fetch('/api/vision', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonResponse<{ text: string }>(res, 'Vision analysis failed');
  return data.text;
}

export async function generateStudyMaterial(payload: {
  topic: string;
  mode: 'explain' | 'notes' | 'flashcards' | 'quiz' | 'schedule';
  level: 'simple' | 'normal' | 'advanced';
  language: LanguageCode;
}): Promise<StudyResult> {
  const res = await fetch('/api/study/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const rawText = await res.text();
  let parsed: Record<string, unknown> | null = null;
  try {
    parsed = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : null;
  } catch {
    parsed = null;
  }

  if (!res.ok) {
    const message =
      parsed && typeof parsed.error === 'string' && parsed.error
        ? parsed.error
        : rawText.trim().slice(0, 400) || `Study generation failed (HTTP ${res.status})`;
    const rawResponse =
      parsed && typeof parsed.rawResponse === 'string' ? parsed.rawResponse : rawText;
    const finishReason =
      parsed && typeof parsed.finishReason === 'string'
        ? parsed.finishReason
        : `HTTP_${res.status}`;
    throw new StudyApiError(message, {
      rawResponse,
      finishReason,
      status: res.status,
    });
  }

  if (parsed && typeof parsed === 'object') {
    const result = parsed as unknown as StudyResult;
    console.log('[J.A.R.V.I.S Study Client]', {
      mode: result.mode,
      finishReason: result.finishReason,
      rawResponse: result.rawResponse,
    });
    return result;
  }

  // Fallback to plain text if server returned non-JSON OK payload
  console.log('[J.A.R.V.I.S Study Client Fallback]', {
    mode: payload.mode,
    finishReason: 'PLAIN_TEXT_RESPONSE',
    rawResponse: rawText,
  });
  return {
    mode: payload.mode,
    topic: payload.topic,
    level: payload.level,
    markdown: rawText,
    fallbackPlainText: true,
    rawResponse: rawText,
    finishReason: 'PLAIN_TEXT_RESPONSE',
  };
}

export async function analyzeStudyDocument(payload: {
  fileBase64: string;
  mimeType: string;
  fileName: string;
  language: LanguageCode;
}): Promise<StudyResult> {
  const res = await fetch('/api/study/analyze-file', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const rawText = await res.text();
  let parsed: Record<string, unknown> | null = null;
  try {
    parsed = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : null;
  } catch {
    parsed = null;
  }

  if (!res.ok) {
    const message =
      parsed && typeof parsed.error === 'string' && parsed.error
        ? parsed.error
        : rawText.trim().slice(0, 400) || `File analysis failed (HTTP ${res.status})`;
    const rawResponse =
      parsed && typeof parsed.rawResponse === 'string' ? parsed.rawResponse : rawText;
    const finishReason =
      parsed && typeof parsed.finishReason === 'string'
        ? parsed.finishReason
        : `HTTP_${res.status}`;
    throw new StudyApiError(message, {
      rawResponse,
      finishReason,
      status: res.status,
    });
  }

  if (parsed && typeof parsed === 'object') {
    const result = parsed as unknown as StudyResult;
    console.log('[J.A.R.V.I.S Study File Client]', {
      mode: result.mode,
      finishReason: result.finishReason,
      rawResponse: result.rawResponse,
    });
    return result;
  }

  return {
    mode: 'file',
    topic: payload.fileName,
    level: 'normal',
    markdown: rawText,
    fallbackPlainText: true,
    rawResponse: rawText,
    finishReason: 'PLAIN_TEXT_RESPONSE',
  };
}

export async function solveStemProblem(payload: {
  problem: string;
  imageBase64?: string;
  mimeType?: string;
  deepThink: boolean;
}): Promise<MathSolutionResult> {
  const res = await fetch('/api/solver/solve', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse<MathSolutionResult>(res, 'Solver request failed');
}

export async function generatePlanAndFlowchart(payload: {
  idea: string;
  deepThink: boolean;
}): Promise<PlanResult> {
  const res = await fetch('/api/plans/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse<PlanResult>(res, 'Plan generation failed');
}

export async function generateBuiltApp(payload: {
  prompt: string;
  currentCode?: string;
  improveInstruction?: string;
  deepThink: boolean;
}): Promise<{ html: string; summary: string }> {
  const res = await fetch('/api/build/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse<{ html: string; summary: string }>(res, 'App builder request failed');
}

export async function transcribeAudioClip(payload: {
  audioBase64: string;
  mimeType: string;
  language: LanguageCode;
}): Promise<string> {
  const res = await fetch('/api/transcribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonResponse<{ text: string }>(res, 'Audio transcription failed');
  return data.text;
}
