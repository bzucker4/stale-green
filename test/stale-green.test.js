'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { isTestRun } = require('../scripts/stale-green.js');

const script = path.join(__dirname, '..', 'scripts', 'stale-green.js');

function session() {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'sg-'));
  return (event) => execFileSync('node', [script], {
    input: JSON.stringify({ session_id: 's1', ...event }),
    env: { ...process.env, CLAUDE_PLUGIN_DATA: data },
    encoding: 'utf8',
  });
}
const edit = (file) => ({ hook_event_name: 'PostToolUse', tool_name: 'Edit', tool_input: { file_path: file } });
const bash = (command) => ({ hook_event_name: 'PostToolUse', tool_name: 'Bash', tool_input: { command } });
const stop = { hook_event_name: 'Stop', stop_hook_active: false };

test('blocks an untested edit, once', () => {
  const run = session();
  run(edit('/p/app.js'));
  assert.match(JSON.parse(run(stop)).reason, /app\.js/);
  assert.strictEqual(run({ ...stop, stop_hook_active: true }), '');
});

test('a passing test run clears it, a later edit sets it again', () => {
  const run = session();
  run(edit('/p/app.js'));
  run(bash('npm test'));
  assert.strictEqual(run(stop), '');
  run(edit('/p/app.js'));
  assert.match(run(stop), /block/);
});

test('silent when nothing but docs changed', () => {
  const run = session();
  run(edit('/p/README.md'));
  assert.strictEqual(run(stop), '');
});

test('counts real test runs', () => {
  for (const c of ['npm test', 'cd api && pytest -q', 'CI=1 pnpm run test:unit', 'go test ./... 2>&1',
    'python -m pytest', 'node --test', './gradlew test']) {
    assert.ok(isTestRun(c), c);
  }
  assert.ok(isTestRun('just verify', 'just verify'));
});

test('rejects runs that can hide a failure, and non-runs', () => {
  for (const c of ['npm test | tail -5', 'pytest || true', 'npm test; echo ok', 'npm test &',
    'echo "npm test"', 'grep pytest setup.py', 'pytest --collect-only', 'npm install']) {
    assert.ok(!isTestRun(c), c);
  }
});
