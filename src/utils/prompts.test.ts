import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildSystemInstruction,
  clampHumorBalance,
  deriveHumorLevelFromBalance,
  getHumorBalanceDescriptor,
} from './prompts';

test('clampHumorBalance clamps out-of-range values and falls back cleanly', () => {
  assert.equal(clampHumorBalance(-10), 0);
  assert.equal(clampHumorBalance(145), 100);
  assert.equal(clampHumorBalance(42.4), 42);
  assert.equal(clampHumorBalance(undefined, 'off'), 10);
  assert.equal(clampHumorBalance(undefined, 'low'), 45);
  assert.equal(clampHumorBalance(undefined, 'high'), 80);
});

test('deriveHumorLevelFromBalance maps numeric slider to discrete humor levels', () => {
  assert.equal(deriveHumorLevelFromBalance(0), 'off');
  assert.equal(deriveHumorLevelFromBalance(15), 'off');
  assert.equal(deriveHumorLevelFromBalance(35), 'low');
  assert.equal(deriveHumorLevelFromBalance(55), 'low');
  assert.equal(deriveHumorLevelFromBalance(85), 'high');
});

test('buildSystemInstruction reflects real-time aggression vs humor slider balance', () => {
  const aggressivePrompt = buildSystemInstruction('off', 'en', true, 5);
  assert.match(aggressivePrompt, /Tactical Intensity/);
  assert.equal(getHumorBalanceDescriptor(5).label, 'Tactical / Intense');

  const balancedPrompt = buildSystemInstruction('low', 'hinglish', true, 50);
  assert.match(balancedPrompt, /Balanced/);
  assert.match(balancedPrompt, /Hinglish/);

  const humorousPrompt = buildSystemInstruction('high', 'en', false, 95);
  assert.match(humorousPrompt, /Maximum Humor/);
  assert.match(humorousPrompt, /thorough, well-structured detail/);
});
