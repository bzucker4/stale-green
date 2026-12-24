'use strict';
// One flag file per session: an edit creates it, a passing test run removes it,
// and Stop blocks once while it exists.
const fs = require('fs');
const os = require('os');
const path = require('path');

const RUNNERS = [
  '(npm|pnpm|yarn|bun)( run)? test(:[\\w-]+)?',
  '(npx |pnpm exec |yarn |bunx )?(vitest|jest|playwright test)',
  '((uv|poetry) run )?(python3? -m )?(pytest|unittest)',
  'node( --[\\w-]+(=\\S+)?)* --test',
  '(go|cargo|deno|dotnet|mix|swift) test',
  'make (test|check)',
  '(\\./)?(mvnw?|gradlew?) (\\S+ )*(test|verify|check)',
  '(bundle exec )?(rspec|rails test)',
  '(vendor/bin/)?phpunit',
];
const NOT_A_RUN = /\s--(help|version|collect-only|listTests)\b/;
const DOCS = /\.(md|mdx|txt|rst)$/i;

// True only when exit code 0 proves the tests passed. PostToolUse fires on success,
// but a pipe, `||`, `;` or `&` can report success for a failed run.
function isTestRun(command, extra) {
  const cmd = command.trim().replace(/\d?>&\d|&>/g, '>');
  const segments = cmd.split('&&').map((s) => s.trim().replace(/^(\w+=\S* )+/, ''));
  if (segments.some((s) => /[|;&\n]/.test(s))) return false;
  const runners = extra ? [...RUNNERS, extra] : RUNNERS;
  const re = new RegExp(`^(${runners.join('|')})(\\s|$)`);
  return segments.some((s) => re.test(s) && !NOT_A_RUN.test(s));
}

function main(input) {
  const dir = process.env.CLAUDE_PLUGIN_DATA || path.join(os.tmpdir(), 'stale-green');
  const flag = path.join(dir, `${String(input.session_id).replace(/[^\w-]/g, '_')}.dirty`);
  const tool = input.tool_input || {};

  if (input.hook_event_name === 'Stop') {
    if (input.stop_hook_active || !fs.existsSync(flag)) return;
    const file = fs.readFileSync(flag, 'utf8');
    process.stdout.write(JSON.stringify({
      decision: 'block',
      reason: `stale-green: ${file} changed after the last passing test run. ` +
        'Run the tests now, as their own command (no pipe, `||` or `;`, which hide failures). ' +
        'If they cannot be run, tell the user the change is untested.',
    }));
    return;
  }

  if (input.tool_name === 'Bash') {
    if (!tool.run_in_background && isTestRun(tool.command || '', process.env.STALE_GREEN_COMMANDS)) {
      fs.rmSync(flag, { force: true });
    }
    return;
  }

  const file = tool.file_path || tool.notebook_path;
  if (!file || DOCS.test(file)) return;
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(flag, file);
}

if (require.main === module) main(JSON.parse(fs.readFileSync(0, 'utf8')));
module.exports = { isTestRun };
