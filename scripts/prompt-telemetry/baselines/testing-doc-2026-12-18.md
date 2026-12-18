# Testing-doc census, 26 Oct to 18 Dec 2026: the baseline

`testing-doc.py --days 54`, run 2026-12-18 03:03Z, minutes after PR #726 merged (`734d9f9824b`); `origin/main` was `c8eebc68084`. PR #726 moves the test-writing conventions out of `AGENTS.md` into `docs/internals/15_testing.md` and leaves one pointer: "read those two sections before writing a server or browser test". `compare.py` reads this file's "inline" column by row label. It replaces the 2026-10-27 baseline, taken for PR #460 (the same cut, closed unmerged), whose inline column held 16 test writers.

**Classed by prompt, not by date.** `AGENTS.md` is read from the session's own checkout, so the change reaches a thread when its worktree is made from a `main` that carries #726, not at a release, and an older worktree keeps the old text for its whole life. Each session is classed by the `AGENTS.md` in its stored system prompt (`sections.project_context`): **pointer** if it names `docs/internals/15_testing.md`, **inline** if it carries "Lint enforces this: `t3code/no-test-timeout-or-unreasoned-skip`", else **neither**. On `main` the inline line was present from #445 (2026-10-26 09:18Z) to #726, and no `AGENTS.md` in that span named `15_testing.md`, so the two classes do not overlap.

**The window.** 54 days, not run.sh's 14, so the inline column covers the whole span the inline text was on `main`: 110 test writers instead of the October file's 16. The 4 "neither" writers are sessions from before #445 modified inside the window. A trim-evaluation scan over 1,330 Loom sessions from 27 Oct to 16 Dec, with its own scripts, also found 110 test-writing sessions and none with a test-lint diagnostic on a file it had edited.

**What the baseline says.** None of the 110 read the doc before their first test edit. That is expected: the inline text never named it, and only one session in November and December read it with `read` at all. The read-first row only means something in the pointer column. None hit a test lint on a test it edited, though 106 ran lint after their first test edit, so the lint-hit row's baseline is 0 of 110: with 20 to about 55 pointer writers, two of them hitting a test lint on their own test is enough to flag (over 5%, or z ≥ 2: 2 of 50 gives z ≈ 2.1). The one pointer writer so far is a coder in a worktree made after the merge; it did not read the doc first.

## Method

- **Test writer:** an `edit` or `write` call on a `*.test.ts` or `*.test.tsx` under `apps/` or `packages/` of a loom checkout (an absolute path matching the census's loom-checkout pattern, or a relative path from a loom cwd; `.repos/` and `node_modules` ignored).
- **Read first:** a `read` or `read_full` of `docs/internals/15_testing.md`, or a bash `cat|sed|head|tail|less|more|bat|nl|awk` naming it, before the session's first test edit (tool calls in order).
- **Lint hit:** after the first test edit, a `bash` or `bg_wait` result carrying an oxlint diagnostic for one of the test rules, in either reporter form (`path:line:col: error t3code(<rule>)`, or `t3code(<rule>): …` with `,-[path:line:col]` on the next line), whose path is a test file the session edited. The rules are the six `15_testing.md` names (`no-test-timeout-or-unreasoned-skip`, `no-frame-waits-in-browser-tests`, `no-wall-clock-in-tests`, `no-real-time-wait-in-tests`, `no-polling-loop-in-tests`, `require-disposable-render`) and `no-mock-soup-in-tests` (2026-12-11), which rejects the `vi.mock` usage the inline text described. `no-test-in-loop`, `no-manual-effect-runtime-in-tests` and `no-dom-test-environment` also apply to tests but neither text teaches them, so a hit on one says nothing about the pointer. The `t3code/<rule>` form is `AGENTS.md` text, docs and disable comments, never a diagnostic, so it is not matched. The "any file" row drops the own-file condition: its 4 inline sessions linted existing tests (`session.test.ts`, `threads-sync.test.ts`, `FoundationPersistence.test.ts`, …) that `no-polling-loop-in-tests` or `no-real-time-wait-in-tests` flagged.
- **Excluded:** forks, `/tmp` dev instances, and sessions that edited `docs/internals/15_testing.md` or `oxlint-plugin-t3code/` (authoring, not use): the census's population rules, in `skill-usage-30d.md` under "Populations and method".
- **Role:** the `You are a <role> sub-thread` line in the addendum; loom threads without one are `root`.

## Blind spots

- **Edits through bash are not seen.** A test changed only by `sed -i` or a shell redirect is not a test edit: in October about 20 sessions in 14 days did this, mostly one-line fixups and throwaway probe tests.
- **A read through `rg`, `grep` or a partial path is not seen.** Only `read`/`read_full` and the listed bash readers on the full path count.
- **A hit hidden by truncation is missed.** Some agents run `vp run check 2>&1 | tail -25`, and a `bg_wait` shows only a job's last lines; with hundreds of existing warnings in the repo, an error on the agent's own test can scroll out of view while "Found 1 error" stays. A re-run that shows the diagnostic is then caught.
- **A hit in another session is missed.** A lint that first fails in a shipper or reviewer child, which did not edit the test, is not attributed to the writer.

## Spot checks

- The 4 "any file" hits are each on a test the session did not edit, listed above. Correctly not own-test hits.
- The pointer writer: `packages/provider-pi/src/server/adapter.loom.test.ts`, edited from worktree `t3-c3220eba` with the pointer in its prompt and no read of the doc. Correct.
- A synthetic session (pointer prompt, `read` of the doc, `write` of a browser test, a default-reporter `no-mock-soup-in-tests` diagnostic on it) counts in every pointer row, so the positive path works; no real session in the window had an own-test hit to check it against.

## The output

3589 sessions modified in the last 54 days; 367 forks, /tmp dev instances and sessions editing `docs/internals/15_testing.md` or `oxlint-plugin-t3code/` dropped. Columns: the session's AGENTS.md carries the test conventions inline, the pointer to the doc (PR #726), or neither (before the test lints).

| Sessions                                                                                                   | inline | pointer | neither |
| ---------------------------------------------------------------------------------------------------------- | -----: | ------: | ------: |
| wrote a loom test (`edit`/`write` on `apps/` or `packages/` `*.test.ts(x)`)                                |    110 |       1 |       4 |
| of those, read `docs/internals/15_testing.md` before the first test edit                                   |      0 |       0 |       0 |
| of those, read it only after                                                                               |      0 |       0 |       0 |
| of those, ran lint after the first test edit (`vp run check`, `oxlint`, `check:changed`, `pnpm ship`, ...) |    106 |       0 |       3 |
| of those, a later test-lint diagnostic on a test file they edited                                          |      0 |       0 |       0 |
| of those, a later test-lint diagnostic on any file (pre-existing code included)                            |      4 |       0 |       0 |

| role       | AGENTS.md | wrote a test | read the doc first | lint hit on own test |
| ---------- | --------- | -----------: | -----------------: | -------------------: |
| coder      | inline    |          100 |                  0 |                    0 |
| root       | inline    |            5 |                  0 |                    0 |
| reviewer   | inline    |            4 |                  0 |                    0 |
| researcher | inline    |            1 |                  0 |                    0 |
| coder      | pointer   |            1 |                  0 |                    0 |

Rules hit on own tests (sessions): none.
