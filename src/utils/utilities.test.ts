import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectLocalVoiceIntent,
  evaluateMathExpression,
  formatDuration,
  parseTimerSeconds,
  parseWakePhrase,
} from './utilities';

test('parseWakePhrase detects Hey Jarvis and extracts trailing command', () => {
  assert.deepEqual(parseWakePhrase('Hey Jarvis open YouTube'), {
    hasWakePhrase: true,
    command: 'open YouTube',
  });
  assert.deepEqual(parseWakePhrase('Jarvis, what is the time'), {
    hasWakePhrase: true,
    command: 'what is the time',
  });
  assert.deepEqual(parseWakePhrase('what is the weather'), {
    hasWakePhrase: false,
    command: 'what is the weather',
  });
});

test('evaluateMathExpression handles operator precedence, powers, and spoken math', () => {
  assert.deepEqual(evaluateMathExpression('2 + 3 * 4'), {
    ok: true,
    value: 14,
    expression: '2 + 3 * 4',
  });
  assert.deepEqual(evaluateMathExpression('(10 + 5) / 3'), {
    ok: true,
    value: 5,
    expression: '(10 + 5) / 3',
  });
  assert.deepEqual(evaluateMathExpression('calculate 5 squared plus 10'), {
    ok: true,
    value: 35,
    expression: '5^2 + 10',
  });
  const divZero = evaluateMathExpression('10 / 0');
  assert.equal(divZero.ok, false);
});

test('parseTimerSeconds and formatDuration convert durations accurately', () => {
  assert.equal(parseTimerSeconds('set a timer for 5 minutes'), 300);
  assert.equal(parseTimerSeconds('set timer 90 seconds'), 90);
  assert.equal(parseTimerSeconds('timer 1.5 hours'), 5400);
  assert.equal(formatDuration(305), '05:05');
  assert.equal(formatDuration(3661), '01:01:01');
});

test('detectLocalVoiceIntent identifies camera, timer, todo, and calculation intents', () => {
  assert.deepEqual(detectLocalVoiceIntent('click a photo'), { type: 'camera', selfie: false });
  assert.deepEqual(detectLocalVoiceIntent('take a selfie'), { type: 'camera', selfie: true });
  assert.deepEqual(detectLocalVoiceIntent('add buy batteries to my todo list'), {
    type: 'todo_add',
    text: 'buy batteries',
  });
  const calc = detectLocalVoiceIntent('calculate 12 * 12');
  assert.deepEqual(calc, { type: 'calculate', expression: '12 * 12', value: 144 });
});
