import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');

test('firestore.rules exists and enforces Eight Pillars baseline invariants', () => {
  const rules = fs.readFileSync(rulesPath, 'utf8');
  assert.match(rules, /rules_version\s*=\s*'2'/);
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write:\s*if false;/);
  assert.match(rules, /request\.auth\.token\.email_verified\s*==\s*true/);
  assert.match(rules, /isValidId\(/);
  assert.match(rules, /affectedKeys\(\)\.hasOnly\(/);
  assert.match(rules, /resource\.data\.uid\s*==\s*request\.auth\.uid/);
  assert.match(rules, /data\.humorBalance\s+is\s+number/);

  for (const collection of ['settings', 'messages', 'todos', 'notes', 'reminders']) {
    assert.match(rules, new RegExp(`match /${collection}/\\{`));
  }
});
