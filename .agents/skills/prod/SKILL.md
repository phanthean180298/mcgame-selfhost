---
name: prod
description: "Run one of the 18 production prompts for this repo. Use for \"/prod 3\", \"chạy prompt 3\", \"chạy bộ prompt\", or any production-readiness task (auth, secrets, data safety, payments, ops)."
argument-hint: "Prompt number 1-18, or 'next'"
user-invocable: true
---

# Production prompt runner

`/prod N`: read `prompts/NN.md` (two digits) and the status table in `docs/memory/production-goal.md`. Nothing else up front; never read the other prompt files or all of `docs/`. `/prod next`: first row not done whose dependencies are done. Prompt 11 also takes a feature name.

## Rules

1. Code wins over docs. Confirm each listed problem at file:line before fixing it; skip the ones that no longer hold and say so.
2. Work on a local branch. Commit per finished part. Never commit on `main`, push, or open a PR unless the owner asks.
3. Never touch a real server, real database or live payment gateway. Never print or commit a secret.
4. Each fix has a test that fails before the fix. If the tool to run it is missing, report the fix as "not run", never as done.
5. Stop for the owner only at a line marked GATE, or before something that cannot be undone. Otherwise decide, and record the choice.
6. Finish by updating the prompt's row in the status table (state, branch, what was run, what is left), then report in Vietnamese: result, evidence, remaining.

## Spend few tokens

- Search first (`grep -n`, then a line range). Do not open files over 400 lines whole.
- Read only the `docs/memory/<feature>.md` the prompt names or that matches the package being changed.
- While editing, test the touched package only: `go test ./path/... 2>&1 | grep -Ev '^ok|no test files' | tail -40`. Run `make check` once at the end; it prints failures only.
- Dashboard: `cd dashboard && pnpm typecheck 2>&1 | tail -20`.
- No subagent for work that fits in about 10 tool calls. Client tracing goes to `flash-client-researcher`.
- Load another skill only when the prompt's `Skills:` line names it. Do not restate its rules.
