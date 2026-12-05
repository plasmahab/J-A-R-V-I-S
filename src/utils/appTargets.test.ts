import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APP_TARGETS,
  isAndroidUserAgent,
  parseQuickOpenCommand,
  resolveTarget,
} from './appTargets';

test('mapping table contains at least 30 popular apps and websites', () => {
  assert.ok(APP_TARGETS.length >= 30, `Expected >= 30 targets, got ${APP_TARGETS.length}`);
});

test('resolveTarget maps YouTube with Android deep link and intent fallback', () => {
  const res = resolveTarget('YouTube');
  assert.equal(res.name, 'youtube');
  assert.equal(res.displayName, 'YouTube');
  assert.equal(res.webUrl, 'https://www.youtube.com');
  assert.equal(res.androidDeepLink, 'vnd.youtube://');
  assert.ok(res.androidIntentUrl?.includes('package=com.google.android.youtube'));
});

test('resolveTarget interpolates search query on Google and Maps', () => {
  const google = resolveTarget('Google', 'quantum computing');
  assert.equal(google.webUrl, 'https://www.google.com/search?q=quantum%20computing');

  const maps = resolveTarget('Google Maps', 'Marine Drive Mumbai');
  assert.equal(
    maps.webUrl,
    'https://www.google.com/maps/search/?api=1&query=Marine%20Drive%20Mumbai',
  );
  assert.equal(maps.androidDeepLink, 'geo:0,0?q=Marine%20Drive%20Mumbai');
});

test('parseQuickOpenCommand parses open and search-on phrases', () => {
  assert.deepEqual(parseQuickOpenCommand('open YouTube'), { name: 'YouTube' });
  assert.deepEqual(parseQuickOpenCommand('search Iron Man on Google'), {
    query: 'Iron Man',
    name: 'Google',
  });
  assert.equal(parseQuickOpenCommand('open settings'), null);
});

test('isAndroidUserAgent detects Android accurately', () => {
  assert.equal(
    isAndroidUserAgent('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/125.0'),
    true,
  );
  assert.equal(
    isAndroidUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)'),
    false,
  );
});
