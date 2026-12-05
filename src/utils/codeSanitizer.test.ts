import test from 'node:test';
import assert from 'node:assert/strict';
import { extractHtmlDocument, extractMermaidCode, formatJarvisClock } from './codeSanitizer';

test('extractHtmlDocument unwraps fenced HTML blocks and wraps fragments', () => {
  const fenced = '```html\n<!doctype html><html><body><h1>Hi</h1></body></html>\n```';
  assert.equal(
    extractHtmlDocument(fenced),
    '<!doctype html><html><body><h1>Hi</h1></body></html>',
  );

  const fragment = '<div>Hello</div>';
  const wrapped = extractHtmlDocument(fragment);
  assert.ok(wrapped.startsWith('<!doctype html>'));
  assert.ok(wrapped.includes('<div>Hello</div>'));
});

test('extractMermaidCode unwraps mermaid fences and preserves valid diagrams', () => {
  const fenced = '```mermaid\nflowchart TD\n  A --> B\n```';
  assert.equal(extractMermaidCode(fenced), 'flowchart TD\n  A --> B');

  const fallback = extractMermaidCode('Build API');
  assert.ok(fallback.startsWith('flowchart TD'));
});

test('formatJarvisClock formats uppercase weekday, date, and 12-hour clock', () => {
  const sample = new Date('2026-11-24T15:05:09');
  const formatted = formatJarvisClock(sample);
  assert.equal(formatted.day, 'TUESDAY');
  assert.ok(formatted.timeStr.includes('PM'));
});
