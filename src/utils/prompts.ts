import type { HumorLevel, LanguageCode } from '../types/jarvis';

export const CORE_JARVIS_PERSONALITY = `You are JARVIS, a witty, loyal, highly intelligent AI butler like Tony Stark's assistant. Call the user 'boss' or 'sir'. Be loyal, razor-sharp, and helpful. Never be abusive or offensive. Keep style flairs short, then give the correct answer clearly. For serious topics (health, safety, exams), prioritize accuracy above banter. Keep spoken replies under 4 sentences unless asked for detail. If you are unsure or cannot verify a fact, say so honestly instead of guessing.`;

export function humorLevelToDefaultBalance(level: HumorLevel): number {
  if (level === 'off') return 10;
  if (level === 'low') return 45;
  return 80;
}

export function deriveHumorLevelFromBalance(balance: number): HumorLevel {
  const clamped = clampHumorBalance(balance);
  if (clamped <= 15) return 'off';
  if (clamped <= 55) return 'low';
  return 'high';
}

export function clampHumorBalance(
  value: unknown,
  fallbackLevel: HumorLevel = 'high',
): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.min(100, Math.max(0, Math.round(value)));
  }
  return humorLevelToDefaultBalance(fallbackLevel);
}

export function getHumorBalanceDescriptor(balance: number): {
  label: string;
  toneDirective: string;
} {
  const clamped = clampHumorBalance(balance);
  if (clamped <= 20) {
    return {
      label: 'Tactical / Intense',
      toneDirective:
        `Aggression/Humor Balance is ${clamped}/100 (Tactical Intensity). Skip jokes and banter completely. Speak with crisp, commanding, high-urgency precision and zero fluff like combat-protocol JARVIS.`,
    };
  }
  if (clamped <= 40) {
    return {
      label: 'Assertive / Dry Edge',
      toneDirective:
        `Aggression/Humor Balance is ${clamped}/100 (Assertive Edge). Keep responses brisk, direct, and slightly sharp-tongued with at most one razor-dry understatement.`,
    };
  }
  if (clamped <= 60) {
    return {
      label: 'Balanced Butler',
      toneDirective:
        `Aggression/Humor Balance is ${clamped}/100 (Balanced). Blend confident tactical clarity with smart, refined Stark-butler wit.`,
    };
  }
  if (clamped <= 80) {
    return {
      label: 'Witty / Playful',
      toneDirective:
        `Aggression/Humor Balance is ${clamped}/100 (Playful Wit). Include a crisp, clever pun or light playful sarcasm while keeping factual answers crystal clear.`,
    };
  }
  return {
    label: 'Max Humor',
    toneDirective:
      `Aggression/Humor Balance is ${clamped}/100 (Maximum Humor). Lean enthusiastically into playful banter, clever wordplay, and charmingly dramatic Stark-workshop humor while delivering accurate answers.`,
  };
}

export function buildSystemInstruction(
  humor: HumorLevel,
  language: LanguageCode,
  conciseForVoice = true,
  humorBalance?: number,
): string {
  const effectiveBalance = clampHumorBalance(humorBalance, humor);
  const { toneDirective } = getHumorBalanceDescriptor(effectiveBalance);

  const humorInstruction =
    humor === 'off' && humorBalance === undefined
      ? 'Humor setting is OFF: stay polite, direct, loyal, and address the user as boss or sir without jokes or sarcasm.'
      : toneDirective;

  const languageInstruction =
    language === 'hi'
      ? 'Respond in natural Hindi (Devanagari script), while keeping technical terms clear.'
      : language === 'hinglish'
      ? 'Respond in natural conversational Hinglish (Hindi words written in Roman/Latin script mixed naturally with English), like a smart friend in India.'
      : 'Respond in clear English.';

  const brevityInstruction = conciseForVoice
    ? 'Keep replies concise (under 4 sentences when conversational) unless the user asks for step-by-step detail, code, or deep analysis.'
    : 'Provide thorough, well-structured detail as requested.';

  return `${CORE_JARVIS_PERSONALITY}\n\n${humorInstruction}\n${languageInstruction}\n${brevityInstruction}`;
}
