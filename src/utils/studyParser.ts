import type { Flashcard, QuizQuestion } from '../types/jarvis';

export interface JsonParseAttempt {
  ok: boolean;
  data?: unknown;
  cleaned: string;
  error?: string;
}

/**
 * Strips ```json / ``` code fences and trims any non-JSON text
 * before the first `{` or `[` and after the last `}` or `]`.
 */
export function extractJsonSubstring(rawText: string): string {
  let text = rawText.trim();
  if (!text) return '';

  // Remove markdown code fences (```json ... ``` or ``` ... ```)
  const fencedMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fencedMatch && fencedMatch[1]) {
    text = fencedMatch[1].trim();
  } else {
    text = text
      .replace(/^```(?:json)?\s*\n?/i, '')
      .replace(/\n?```\s*$/i, '')
      .trim();
  }

  const firstBrace = text.indexOf('{');
  const firstBracket = text.indexOf('[');

  let startIdx = -1;
  let openChar: '{' | '[' | null = null;

  if (firstBrace !== -1 && (firstBracket === -1 || firstBrace < firstBracket)) {
    startIdx = firstBrace;
    openChar = '{';
  } else if (firstBracket !== -1) {
    startIdx = firstBracket;
    openChar = '[';
  }

  if (startIdx === -1 || !openChar) {
    return text;
  }

  const closeChar = openChar === '{' ? '}' : ']';
  const matchingLast = text.lastIndexOf(closeChar);
  const fallbackLast = Math.max(text.lastIndexOf('}'), text.lastIndexOf(']'));
  const endIdx = matchingLast > startIdx ? matchingLast : fallbackLast;

  if (endIdx <= startIdx) {
    return text.slice(startIdx).trim();
  }

  return text.slice(startIdx, endIdx + 1).trim();
}

/**
 * Safely cleans and parses JSON inside try/catch without ever throwing.
 */
export function tryParseStudyJson(rawText: string | undefined): JsonParseAttempt {
  if (!rawText || !rawText.trim()) {
    return {
      ok: false,
      cleaned: '',
      error: 'Empty response from model.',
    };
  }

  const cleaned = extractJsonSubstring(rawText);
  try {
    const data = JSON.parse(cleaned) as unknown;
    return { ok: true, data, cleaned };
  } catch (err) {
    return {
      ok: false,
      cleaned,
      error: err instanceof Error ? err.message : 'Unable to parse JSON.',
    };
  }
}

export function shouldDownsizeOnFinishReason(finishReason: string | undefined): boolean {
  return String(finishReason ?? '').trim().toUpperCase() === 'MAX_TOKENS';
}

/**
 * Validates and normalizes parsed flashcards, filling safe defaults for missing fields
 * instead of throwing errors.
 */
export function normalizeFlashcardsResult(data: unknown): Flashcard[] {
  if (!data || typeof data !== 'object') {
    return [];
  }

  const rawList = Array.isArray(data)
    ? data
    : Array.isArray((data as Record<string, unknown>).flashcards)
    ? ((data as Record<string, unknown>).flashcards as unknown[])
    : Array.isArray((data as Record<string, unknown>).cards)
    ? ((data as Record<string, unknown>).cards as unknown[])
    : Array.isArray((data as Record<string, unknown>).items)
    ? ((data as Record<string, unknown>).items as unknown[])
    : [];

  const result: Flashcard[] = [];
  for (let i = 0; i < rawList.length; i++) {
    const entry = rawList[i];
    if (typeof entry === 'string' && entry.trim()) {
      result.push({
        front: entry.trim(),
        back: 'Review this concept in your study notes.',
      });
      continue;
    }
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const front = String(obj.front ?? obj.prompt ?? obj.term ?? obj.question ?? '').trim();
    const back = String(obj.back ?? obj.answer ?? obj.definition ?? obj.explanation ?? '').trim();
    if (!front && !back) continue;
    result.push({
      front: front || `Key Concept ${i + 1}`,
      back: back || 'Explanation not provided for this card.',
    });
  }

  return result;
}

/**
 * Validates and normalizes parsed MCQ quiz items, filling safe defaults for missing fields
 * instead of throwing errors.
 */
export function normalizeQuizResult(data: unknown): QuizQuestion[] {
  if (!data || typeof data !== 'object') {
    return [];
  }

  const rawList = Array.isArray(data)
    ? data
    : Array.isArray((data as Record<string, unknown>).quiz)
    ? ((data as Record<string, unknown>).quiz as unknown[])
    : Array.isArray((data as Record<string, unknown>).questions)
    ? ((data as Record<string, unknown>).questions as unknown[])
    : Array.isArray((data as Record<string, unknown>).items)
    ? ((data as Record<string, unknown>).items as unknown[])
    : [];

  const result: QuizQuestion[] = [];
  for (let i = 0; i < rawList.length; i++) {
    const entry = rawList[i];
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const question = String(obj.question ?? obj.prompt ?? obj.title ?? '').trim();

    let options: string[] = [];
    if (Array.isArray(obj.options)) {
      options = obj.options
        .map((opt) => (opt === null || opt === undefined ? '' : String(opt).trim()))
        .filter(Boolean);
    } else if (Array.isArray(obj.choices)) {
      options = obj.choices
        .map((opt) => (opt === null || opt === undefined ? '' : String(opt).trim()))
        .filter(Boolean);
    }

    if (!question && options.length === 0) continue;

    if (options.length === 0) {
      options = ['Option A', 'Option B', 'Option C', 'Option D'];
    } else if (options.length === 1) {
      options.push('None of the above');
    }

    const parsedIdx = Number(obj.correctIndex ?? obj.answerIndex ?? 0);
    const correctIndex =
      Number.isInteger(parsedIdx) && parsedIdx >= 0 && parsedIdx < options.length
        ? parsedIdx
        : 0;

    const explanation =
      String(obj.explanation ?? obj.rationale ?? obj.reason ?? '').trim() ||
      'Review the core principle behind this question.';

    result.push({
      question: question || `Practice Question ${i + 1}`,
      options,
      correctIndex,
      explanation,
    });
  }

  return result;
}
