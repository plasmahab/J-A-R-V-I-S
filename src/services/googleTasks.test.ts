import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatTaskDueLabel,
  toDateInputValue,
  toRfc3339DueDate,
} from './googleTasks.ts';

test('toRfc3339DueDate formats YYYY-MM-DD cleanly', () => {
  assert.equal(toRfc3339DueDate('2026-12-05'), '2026-12-05T00:00:00.000Z');
  assert.equal(toRfc3339DueDate(''), undefined);
  assert.equal(toRfc3339DueDate(null), undefined);
  assert.equal(toRfc3339DueDate('not-a-date'), undefined);
});

test('toDateInputValue extracts YYYY-MM-DD from RFC 3339 timestamps', () => {
  assert.equal(toDateInputValue('2026-12-05T00:00:00.000Z'), '2026-12-05');
  assert.equal(toDateInputValue(undefined), '');
  assert.equal(toDateInputValue('invalid'), '');
});

test('formatTaskDueLabel formats readable date strings', () => {
  const formatted = formatTaskDueLabel('2026-12-05T00:00:00.000Z');
  assert.ok(formatted && formatted.includes('2026'));
  assert.equal(formatTaskDueLabel(undefined), null);
});
