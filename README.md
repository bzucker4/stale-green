# stale-green

Stops Claude Code from calling work done when files changed after the last passing test run.

A test run goes green, Claude makes one more edit, then reports success. The green result is now stale. This plugin notices and sends Claude back to run the tests.

## Install

```
/plugin marketplace add bzucker4/stale-green
/plugin install stale-green@stale-green
```

Needs `node` (18 or later) on your PATH. No dependencies, no network calls.

## How it works

1. An edit through `Write`, `Edit`, `MultiEdit` or `NotebookEdit` marks the session as untested. Docs (`.md`, `.mdx`, `.txt`, `.rst`) are ignored.
2. A passing test command clears the mark.
3. If Claude tries to finish while the mark is set, the `Stop` hook blocks once and asks for a test run, or a plain statement that the change is untested.

Recognised runners: `npm`/`pnpm`/`yarn`/`bun test`, `vitest`, `jest`, `playwright test`, `pytest`, `unittest`, `node --test`, `go test`, `cargo test`, `deno test`, `dotnet test`, `mix test`, `swift test`, `make test`, Maven, Gradle, `rspec`, `rails test`, `phpunit`.

A run only counts if its exit code can't lie. `npm test | tail`, `pytest || true` and `npm test; echo ok` are ignored, because they can succeed when the tests fail. Background runs are ignored too.

For your own command, set a regex before starting Claude Code:

```bash
export STALE_GREEN_COMMANDS='just verify|\./scripts/check\.sh'
```

## Limits

- Edits made by shell commands (`sed -i`, code generators) are not seen.
- Running one test file counts as a test run. It does not check coverage.
- It blocks once per stop, so it is a reminder with teeth, not a CI gate.
- In a project with no tests, Claude is asked once per stop to say the change is untested.

## Develop

```bash
npm test
```

## Support

If this saved you a broken push, you can [sponsor on GitHub](https://github.com/sponsors/bzucker4).

MIT license.
