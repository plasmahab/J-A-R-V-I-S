/**
 * Pure utility functions for wake-phrase detection, safe math evaluation,
 * timer formatting, and voice command routing.
 */

export interface WakeParseResult {
  hasWakePhrase: boolean;
  command: string;
}

const WAKE_PATTERNS = [
  /^(?:hey|hi|ok|okay|yo|hello)\s+jarvis[,:\s-]*/i,
  /^jarvis[,:\s-]+/i,
];

export function parseWakePhrase(transcript: string): WakeParseResult {
  const cleaned = transcript.trim();
  for (const pattern of WAKE_PATTERNS) {
    if (pattern.test(cleaned)) {
      return {
        hasWakePhrase: true,
        command: cleaned.replace(pattern, '').trim(),
      };
    }
  }
  return {
    hasWakePhrase: false,
    command: cleaned,
  };
}

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) {
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

export function parseTimerSeconds(text: string): number | null {
  const match = text.match(/(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)\b/i);
  if (!match) return null;
  const value = parseFloat(match[1]);
  if (!Number.isFinite(value) || value <= 0) return null;
  const unit = match[2].toLowerCase();
  if (unit.startsWith('h')) return Math.round(value * 3600);
  if (unit.startsWith('m')) return Math.round(value * 60);
  return Math.round(value);
}

/**
 * Safe recursive-descent arithmetic parser (no eval or Function).
 * Supports +, -, *, /, %, ^, parentheses, and spoken math phrases.
 */
export function normalizeSpokenMath(input: string): string {
  return input
    .toLowerCase()
    .replace(/^(?:calculate|compute|what is|what's|evaluate|solve)\s+/i, '')
    .replace(/\bplus\b/g, '+')
    .replace(/\bminus\b/g, '-')
    .replace(/\b(?:times|multiplied by|into)\b/g, '*')
    .replace(/\b(?:divided by|over|by)\b/g, '/')
    .replace(/\bmodulo\b|\bmod\b/g, '%')
    .replace(/\bto the power of\b|\bpower\b/g, '^')
    .replace(/\s*\bsquared\b/g, '^2')
    .replace(/\s*\bcubed\b/g, '^3')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/[?]/g, '')
    .trim();
}

export function evaluateMathExpression(rawInput: string): { ok: true; value: number; expression: string } | { ok: false; error: string } {
  const expr = normalizeSpokenMath(rawInput);
  if (!expr) {
    return { ok: false, error: 'Empty expression' };
  }
  if (!/^[0-9+\-*/%^().\s]+$/.test(expr)) {
    return { ok: false, error: 'Contains unsupported symbols' };
  }

  const tokens: string[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let num = '';
      let dots = 0;
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        if (expr[i] === '.') dots++;
        if (dots > 1) return { ok: false, error: 'Malformed number' };
        num += expr[i++];
      }
      tokens.push(num);
      continue;
    }
    if ('+-*/%^()'.includes(ch)) {
      tokens.push(ch);
      i++;
      continue;
    }
    return { ok: false, error: `Unexpected character: ${ch}` };
  }

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseExpression(): number {
    let val = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseTerm();
      val = op === '+' ? val + right : val - right;
    }
    return val;
  }

  function parseTerm(): number {
    let val = parsePower();
    while (peek() === '*' || peek() === '/' || peek() === '%') {
      const op = consume();
      const right = parsePower();
      if (op === '*') val *= right;
      else if (op === '/') {
        if (right === 0) throw new Error('Division by zero');
        val /= right;
      } else {
        if (right === 0) throw new Error('Modulo by zero');
        val %= right;
      }
    }
    return val;
  }

  function parsePower(): number {
    const base = parseUnary();
    if (peek() === '^') {
      consume();
      const exp = parsePower();
      return Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary(): number {
    if (peek() === '-') {
      consume();
      return -parseUnary();
    }
    if (peek() === '+') {
      consume();
      return parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    const tok = peek();
    if (tok === undefined) throw new Error('Unexpected end of expression');
    if (tok === '(') {
      consume();
      const val = parseExpression();
      if (consume() !== ')') throw new Error('Mismatched parentheses');
      return val;
    }
    consume();
    const num = Number(tok);
    if (!Number.isFinite(num)) throw new Error(`Invalid number: ${tok}`);
    return num;
  }

  try {
    const value = parseExpression();
    if (pos !== tokens.length || !Number.isFinite(value)) {
      return { ok: false, error: 'Invalid syntax' };
    }
    const rounded = Math.round(value * 1e10) / 1e10;
    return { ok: true, value: rounded, expression: expr };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Calculation failed' };
  }
}

export type LocalVoiceIntent =
  | { type: 'camera'; selfie: boolean }
  | { type: 'tab'; tab: 'talk' | 'study' | 'build' | 'camera' | 'plans' | 'drive' | 'settings' }
  | { type: 'timer'; seconds: number; label: string }
  | { type: 'todo_add'; text: string }
  | { type: 'note_add'; title: string; body: string }
  | { type: 'reminder_add'; text: string; timeLabel: string }
  | { type: 'calculate'; expression: string; value: number };

export function detectLocalVoiceIntent(rawText: string): LocalVoiceIntent | null {
  const text = rawText.trim();
  const lower = text.toLowerCase();

  if (/\b(take a selfie|click a selfie|selfie)\b/.test(lower)) {
    return { type: 'camera', selfie: true };
  }
  if (/\b(click a photo|take a photo|take a picture|click photo|capture photo|snap a photo)\b/.test(lower)) {
    return { type: 'camera', selfie: false };
  }
  if (/^(?:open|go to|show)\s+(?:the\s+)?(camera|study|build|plans|drive|settings|talk)\s*(?:tab|screen|view)?$/i.test(lower)) {
    const m = lower.match(/(camera|study|build|plans|drive|settings|talk)/i);
    if (m) {
      return { type: 'tab', tab: m[1].toLowerCase() as LocalVoiceIntent extends { tab: infer T } ? T : never };
    }
  }
  if (/\bset (?:a )?timer\b/i.test(lower)) {
    const secs = parseTimerSeconds(lower);
    if (secs) {
      return { type: 'timer', seconds: secs, label: `Timer (${formatDuration(secs)})` };
    }
  }
  const todoMatch = text.match(/^(?:add|put)\s+(.+?)\s+(?:to|in|on)\s+(?:my\s+)?(?:to-?do|task)\s*(?:list)?$/i);
  if (todoMatch) {
    return { type: 'todo_add', text: todoMatch[1].trim() };
  }
  const noteMatch = text.match(/^(?:take a note|note down|save note)[:\s]+(.+)$/i);
  if (noteMatch) {
    const body = noteMatch[1].trim();
    return { type: 'note_add', title: body.slice(0, 32), body };
  }
  const reminderMatch = text.match(/^remind me (?:to\s+)?(.+?)(?:\s+(?:at|in)\s+(.+))?$/i);
  if (reminderMatch) {
    return {
      type: 'reminder_add',
      text: reminderMatch[1].trim(),
      timeLabel: reminderMatch[2]?.trim() || 'Soon',
    };
  }
  if (/^(?:calculate|compute|evaluate)\s+/i.test(lower)) {
    const res = evaluateMathExpression(text);
    if (res.ok) {
      return { type: 'calculate', expression: res.expression, value: res.value };
    }
  }

  return null;
}
