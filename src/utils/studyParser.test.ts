import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractJsonSubstring,
  normalizeFlashcardsResult,
  normalizeQuizResult,
  shouldDownsizeOnFinishReason,
  tryParseStudyJson,
} from './studyParser';

test('extractJsonSubstring strips markdown fences and surrounding prose', () => {
  const input =
    'Here is your quiz, boss:\n```json\n{"quiz":[{"question":"What is F?","options":["ma","mv"],"correctIndex":0,"explanation":"Newton 2nd law"}]}\n```\nHope this helps!';
  const extracted = extractJsonSubstring(input);
  assert.equal(
    extracted,
    '{"quiz":[{"question":"What is F?","options":["ma","mv"],"correctIndex":0,"explanation":"Newton 2nd law"}]}',
  );
});

test('tryParseStudyJson parses wrapped JSON cleanly and handles malformed JSON without throwing', () => {
  const valid = tryParseStudyJson('Sure!\n[\n{"front":"Inertia","back":"Resistance to change"}\n]\nDone.');
  assert.equal(valid.ok, true);
  assert.ok(Array.isArray(valid.data));

  const broken = tryParseStudyJson('Here is broken text {"quiz": [{"question": "Q1"');
  assert.equal(broken.ok, false);
  assert.ok(broken.error);
});

test('normalizeQuizResult and normalizeFlashcardsResult fill defaults instead of throwing', () => {
  const quiz = normalizeQuizResult({
    quiz: [
      {
        question: 'Unit of Force?',
        options: ['Newton', 'Joule'],
        correctIndex: 99,
      },
      {
        options: [],
      },
    ],
  });

  assert.equal(quiz.length, 1);
  assert.equal(quiz[0].correctIndex, 0);
  assert.equal(quiz[0].explanation, 'Review the core principle behind this question.');

  const flashcards = normalizeFlashcardsResult([
    { front: 'Momentum' },
    { back: 'Rate of change of momentum equals force.' },
  ]);

  assert.equal(flashcards.length, 2);
  assert.equal(flashcards[0].back, 'Explanation not provided for this card.');
  assert.equal(flashcards[1].front, 'Key Concept 2');
});

test('shouldDownsizeOnFinishReason detects MAX_TOKENS accurately', () => {
  assert.equal(shouldDownsizeOnFinishReason('MAX_TOKENS'), true);
  assert.equal(shouldDownsizeOnFinishReason('max_tokens'), true);
  assert.equal(shouldDownsizeOnFinishReason('STOP'), false);
  assert.equal(shouldDownsizeOnFinishReason(undefined), false);
});
