## Appendix B.2: docs and `AGENTS.md` (5 files, 5 hunks, 12 `loom:` lines)

Read with §7 (the rules), §8 (the rulings) and the cross-zone table in §7.3. Written from a read of both sides of every hunk in the trial merge; "@line" numbers are lines of the mid-merge trial file and move as hunks resolve. A row marked "reads" in the last column is on Gate 1's list. **Owner: S1 lead, closing** (B.2's hunks and the gate-command edits of DL-3507). Gate 1 `reads` rows: 3.

Small again, but this week's `AGENTS.md` change is not optional. Upstream's lint and type check rebuild (#53461 `d06407a42c3`, #53486 `67f96926f10`) deletes the root `typecheck` and `tc` scripts and every per-package `typecheck` task (only `apps/marketing`'s `astro check` task survives, `apps/marketing/vite.config.ts` l.16), and adds one root `check` script (`vp run --filter @t3tools/marketing typecheck && effect-tsgo vp check`, trial `package.json` l.35). After it, plain `vp check` and `vp lint` fail with an unknown `effecttsgo` plugin (upstream `AGENTS.md` l.81, upstream `docs/operations/00_development.md` l.82; the plugin's rules are configured in the trial `vite.config.ts` from l.134). Loom's `AGENTS.md` names `vp check` and `vp run typecheck` as the completion gate (l.7, outside the conflict) and `vp run typecheck` again in its Verifying section (l.138 to 139, inside the conflict). Taking Loom's side unedited, as pull 18 did, would leave every Loom agent told to run two commands that fail. So `AGENTS.md` is `HEAD`'s text plus four lines of command facts (DL-3507; §8.2 **`AGENTS.md` (amended)** and **Loom's gates follow upstream's one check**; one wording, written out below as before-and-after blocks), and nothing else upstream wrote. Nothing in any of the five files merged silently against a Loom line (checked: Loom's side resolved over the trial file equals `git show :2:` for `AGENTS.md`, `README.md` and `docs/user/diagnostics.md`; the other two differ only by upstream's own added paragraphs, listed below). Gate 1 reads `AGENTS.md`, `docs/operations/00_development.md` (its first line depends on B.1's `scripts/check-changed.ts` ruling) and `docs/user/thread-sidebar.md` (40 Loom lines against 2).

The zone's bigger consequence is outside its five files: the same command change makes `pnpm ship`'s own gate fail (`scripts/ship.ts` l.239 to 250 run `vp check` and `vp run typecheck`), which would stop this pull's own shipper, and four Loom-only model-read files (the shipper role, the `ship` and `workstream-review-gate` skills, `docs/operations/shipping.md`) name the dead commands. Those edits are under "Unmarked files S1 must edit", the one list the lead's closing works from for DL-3507.

### Paths in this zone
- `AGENTS.md` · 1 hunk · 6 `loom:` lines · [37/4c@136]
- `README.md` · 1 hunk · 1 `loom:` line · [1/3c@42]
- `docs/operations/00_development.md` · 1 hunk · 3 `loom:` lines · [2/2c@74]
- `docs/user/diagnostics.md` · 1 hunk · 1 `loom:` line · [1/1c@10]
- `docs/user/thread-sidebar.md` · 1 hunk · 1 `loom:` line · [40/2c@108]

### Per-hunk doctrine

#### `AGENTS.md` (1 hunk, 6 `loom:` lines)
Upstream's week touched two lines, both in "Verifying": #53486 and #53461 rewrite the `check:changed` bullet (it now lists only `vp run -r test` as the repo-wide check not to run, since `vp check` and `vp run -r typecheck` no longer exist in that form) and the "Iterate with" bullet (`vp run typecheck` becomes `vp run check <paths>`, "format, lint, type errors and the Effect rules in one pass; without paths it checks the whole workspace in about a minute", and "Plain `vp lint` and `vp check` fail with an unknown `effecttsgo` plugin"). Line by line: the first is policy ("Do not run repo-wide checks … CI owns the full suite"), which Loom declined in pulls 17 and 18 (DL-2508; Loom's completion gate is a whole-workspace check and Loom's GitHub CI cancels every run), so it is not taken; the second carries three facts (the command `vp run check`, what it covers, and that plain `vp check`/`vp lint` fail), which are taken into Loom's own lines. The other two upstream lines in the hunk (the test keep bar, the integrated live pass) are base text pull 18 declined (§8.2 **Model-read text**); story testing (#53201) changed no document (`docs/internals/15_testing.md` is unchanged base to target and still carries the same `vi.mock` lines Loom's Verifying section does). Its ban on `vi.mock`, `vi.doMock` and `Layer.mock` lives only in lint (`t3code/no-mock-soup-in-tests`, target `vite.config.ts` l.574 to 578, with a 607-entry legacy allowlist); the lint error explains itself, so no line is added here (follow-up row). Loom's side is `HEAD`'s text. **Resolve the whole file in one step:** `git show HEAD:AGENTS.md > AGENTS.md`, then make the four edits below (one is l.7, outside the conflict). Every path and link Loom's text names resolves in the trial tree (checked: 14 links, 34 code-span paths), the nine `t3code/…` and `shadcn/…` rules it names are configured in the trial `vite.config.ts`, and `OrchestrationEffectWorkerV2.drain`, `vp run lint:mobile`, `dev:seed`, `migrate-dev-db`, `check:changed` and `mobile:install` exist.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @136 | 37/4c | #53486, #53461 (two lines); the keep bar and live-pass lines are base | Loom's Verifying section (check:changed, smallest proof, typecheck line, test rules and the five lint rules, browser-test rules with the example, live pass, Replay provider, `mobile:install`) | model-read text, Loom's plus upstream's facts | Loom's 37 lines, with the first three replaced in place. In the `check:changed` line, "format, lint, knip, typecheck of affected packages and dependents" becomes "format, knip, lint and type check of the affected packages and their dependents" (the rest of the line unchanged; `scripts/check-changed.ts` l.2 to 4). Line "Smallest proof …" becomes: ``- Smallest proof that the change works: `vp test run <files>` for the tests you touched (add `-t "<name>"` for big files), `vp run check <paths>` for the scope you changed, then the completion gates above.`` Line "Use `vp run typecheck` …" becomes: ``- `vp run check` runs through `effect-tsgo vp`, which loads the Effect build of Oxlint; its type-aware pass reports type errors and the Effect rules (`effecttsgo/*`) with the lint rules. It is not cached, so pass paths while iterating. There is no `typescript` package to run.`` Upstream's four lines are not taken. If #673 has landed before S1, `HEAD` already carries its two lines (l.44, l.93, disjoint from these); the four edits and the gate check are unchanged | reads |

Outside the hunk, l.7 (the completion gate, Loom's line) becomes: ``- `vp run check` must pass before considering tasks completed: format, lint, type errors and the Effect rules in one pass. Plain `vp check` and `vp lint` stop with "Unknown plugin: 'effecttsgo'".`` The sub-bullet below it (`vp run lint:mobile`) is unchanged.

**Condition:** these four edits stand if B.1 resolves `package.json` as the trial has it (root `check` script present, `typecheck` and `tc` gone). If B.1 restores a root `typecheck`, revisit; §6.1 and DL-3507 rule that out.

**Gate check:** `git diff HEAD -- AGENTS.md` shows exactly four changed lines (l.7, l.136, l.137, l.138 of the resolved file) and `grep -c '<<<<<<<\|>>>>>>>' AGENTS.md` is 0. Any other difference is a resolution error. Size: the resolved file is 28,717 bytes (`HEAD` 28,520; built and measured in `.artifacts/pull19-measure/scratch/docs/AGENTS.resolved.md`; about 40 bytes less if #673 has landed), under `agentsMdBytes` 29,762 in `apps/server/src/loom/prompt/agentContextLimits.json`, which `agentContextLimit.test.ts` enforces and `pnpm ship` refuses to raise. Upstream's `agentContextBudget.json` does not measure `AGENTS.md`.

#### `README.md` (1 hunk, 1 `loom:` line)
#52507 adds "If you haven't added the Extras bucket, run `scoop bucket add extras` …" under upstream's install table. Loom's README has no install section; diff3 aligned upstream's added lines against Loom's MDX plan screenshot.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @42 | 1/3c | #52507 Scoop Extras sentence, plus upstream's existing `### Command line` heading | `<img src="./docs/screenshots/readme/mdx-plan.png" …>` | take Loom | Loom's line. Upstream's 3 lines belong to a section Loom's README does not have | no |

**Gate check:** `git diff HEAD -- README.md` is empty and `grep -c 'Loom is an unofficial fork, not affiliated with or endorsed by T3 Tools, Inc.' README.md` is 1 (DL-2728; trial l.5, intact).

#### `docs/operations/00_development.md` (1 hunk, 3 `loom:` lines)
#53461 and #53486 rewrite the two "Checks" bullets for the new commands and, silently, the typechecking bullet (trial l.82: "`vp run check` is the one static check …"). #51214 silently adds a custom-frontend hot-reload bullet (trial l.50). Loom's first bullet is base text minus "i18n catalogs" plus the DL-2416 marker; its second is base text.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @74 | 2/2c | #53461, #53486 | `check:changed` line without "i18n catalogs" plus `<!-- loom: i18n step off in check:changed (DL-2416) -->`; base "Focused iteration" line | D | Line 1: upstream's line with "i18n catalogs, " deleted and Loom's marker appended: ``- `vp run check:changed` — CI's fast checks for your branch (format, lint, knip, lint and type check of the affected packages, nearby tests, and React Compiler coverage). <!-- loom: i18n step off in check:changed (DL-2416) -->`` Line 2: upstream's line verbatim (``- Focused iteration: `vp test run <files>`, `vp run check <paths>`, `vp run knip:check`, `vp run lint:mobile`.``). Condition for line 1: B.1 keeps Loom's `const runI18n = false;` in `scripts/check-changed.ts` (trial conflict @620); if B.1 takes upstream's i18n step, take upstream's line 1 verbatim and drop the marker | reads |

**Gate check:** `grep -c loom docs/operations/00_development.md` is 3 (the git prerequisite at l.5, the dev home at l.51, the line above).

#### `docs/user/diagnostics.md` (1 hunk, 1 `loom:` line)
#53574 (`854b50d6081`) extends keep-awake to a pull request watch waiting on running checks. Loom added the Linux polkit sentence (keep-awake refusal on a headless systemd service).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @10 | 1/1c | #53574 | Keep-awake bullet plus the polkit sentence and `<!-- loom: keep-awake polkit refusal -->` | U | One line: upstream's sentence, then Loom's: ``- **Keep awake while agents work**: Prevents the host OS from sleeping while an agent turn is running, or while a pull request watch waits on running checks to resume its thread. On Linux the server needs a login session, or a polkit rule granting `org.freedesktop.login1.inhibit-block-sleep`, to hold the lock, so a server running as a headless systemd user service logs once that keep awake is unavailable and carries on without it. <!-- loom: keep-awake polkit refusal -->`` Feature truth: the pull request clause holds only if B.5 keeps #53574's hold in `apps/server/src/background/KeepAwake.ts` (conflict @160); if B.5 drops it, drop the clause | no |

#### `docs/user/thread-sidebar.md` (1 hunk, 1 `loom:` line)
Loom replaced upstream's one-line **Command palette** bullet with its thread-content search section (39 lines, `<!-- loom: thread-content search -->`, commit `64689ac5dbb`). Upstream left that bullet as base and rewrote the next one, **Copy reference**, for the trimmed thread menu (#54976 `fa870f60983`, #53110): **Copy link** and **Copy other → Thread ID**. Those labels are in the merged `apps/web/src/components/threadActionMenu.logic.ts` (l.504 to 507, merged clean; Loom has no delta in that file).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @108 | 40/2c | #54976 | Loom's search section (39 lines, from "Search threads from the command palette" to "keeps its choice, as it does for the thread list." and the blank line), then the base **Copy reference** line | U | Loom's first 39 lines, then upstream's **Copy reference** line (``- **Copy reference**: … Use **Copy link** in the thread menu (or **Copy thread** on mobile) to force a thread link, or **Copy other → Thread ID** for scripts and the `t3` CLI.``). Upstream's **Command palette** line is not taken (Loom's section replaces it). If B.8 restores the old thread menu, take Loom's Copy line instead | reads |

Silently merged into this file and taken as upstream wrote them: **Thread groups (beta)** (#51000 and nine follow-ups; Labs, per machine), **Pop a thread out into its own window (beta)** (#49694, #51939; desktop only), the subagents bullet rewritten for the Subagents panel and **Lineage** (#49751, #54172), **Ask about a passage** (#50871), dropping a thread on a project folder in the Boring sidebar (#53170) and manual project order (#55365), the auto-settle override moved to the thread title menu (#53110). Each is true of the merged tree unless a feature zone withholds the feature; if one does, its paragraph goes with it. Loom's one marker is intact.

### Silently merged files in this zone Gate 2 should read
- None in `AGENTS.md`, `README.md` or `docs/user/diagnostics.md` (verified above).
- `docs/operations/00_development.md` l.50 (custom frontends on desktop, #51214) and l.82 (`vp run check`, #53461): true of the merged tree if B.1 and B.10 keep those features; Loom's markers at l.5 and l.51 intact.
- `docs/user/thread-sidebar.md`: the paragraphs listed above; their truth follows B.6, B.7 and B.8.
- Both sides also changed `docs/user/composer.md`, `keybindings.md`, `providers-claude.md`, `providers-pi.md`, `remote-access.md`, `subagents.md` and `docs/operations/04_observability.md`, and `evals/package.json`: every Loom-added line survives in the trial (each `+` line of `git diff $B HEAD` found verbatim) and `loom` counts are equal. Meaning checks: `subagents.md` keeps Loom's "Loom's agents do not get `delegate_task`" beside upstream's new panel text (#54172); `remote-access.md` keeps Loom's cross-machine threads section beside #52140 (linked environments out of Labs); `evals/package.json` loses upstream's `typecheck` script and keeps Loom's `explainer-density` and `loom-handback` scripts.

### Unmarked files S1 must edit
The one list for DL-3507 (§8.2 **Loom's gates follow upstream's one check**), all owned by the **S1 lead, closing**. Every edit swaps a command #53461 and #53486 removed for the one that replaced it: facts, not policy. The same edits are written out as before-and-after blocks at the end of this file; the S1 lead loads the `llm-instruction-change` skill before editing the model-read files (`AGENTS.md`, the shipper role, the two skills). B.1's two conflicts that §2.5 also lists (`scripts/check-changed.ts` @619, `package.json` @40) are conflict hunks, not unmarked edits, and stay in B.1.

| File | Line | Now | After the merge |
| --- | --- | --- | --- |
| `AGENTS.md` | l.7 (outside the conflict) | ``- `vp check` and `vp run typecheck` must pass before considering tasks completed.`` | ``- `vp run check` must pass before considering tasks completed: format, lint, type errors and the Effect rules in one pass. Plain `vp check` and `vp lint` stop with "Unknown plugin: 'effecttsgo'".`` |
| `scripts/ship.ts` | l.239 to 250 | two steps: `vp check`, `vp run typecheck` | one step: `{ kind: "check", title: "Gate: vp run check", executable: "vp", args: ["run", "check"] }`. Both old steps would fail on every ship, this pull's `pnpm ship --merge-only` first |
| `scripts/ship.test.ts` | l.48 to 53 | comment "vp check, typecheck" and four `"check"` kinds | comment "Loom's limits vs main, vp run check, the unmarked-delta sweep, the agent-context tests." and three `"check"` kinds |
| `.t3code/roles/shipper.md` | l.1 | "… gates on `vp check` / `vp run typecheck`, pushes, …" | "… gates on `vp run check`, pushes, …" |
| `skills/ship/SKILL.md` | l.24 to 25 | "runs the gate (`vp check`, `vp run typecheck`, the unmarked-delta sweep)" | "runs the gate (`vp run check`, the unmarked-delta sweep)" |
| `skills/workstream-review-gate/SKILL.md` | l.56 to 57 | "re-run project verification (`vp check`, `vp run typecheck`) before submitting" | "re-run project verification (`vp run check`) before submitting" |
| `docs/operations/shipping.md` | l.73 | "`vp check` and `vp run typecheck` must pass on the branch caught up with `origin/main`;" | "`vp run check` must pass on the branch caught up with `origin/main`;" |
| `docs/operations/shipping.md` | l.103 to 104 | "4. Runs the gate: the agent-context limits against `origin/main`'s, `vp check`, `vp run typecheck`, the unmarked-delta sweep, the agent-context tests." | "4. Runs the gate: the agent-context limits against `origin/main`'s, `vp run check`, the unmarked-delta sweep, the agent-context tests." |
| `docs/operations/platform-update.md` | l.333 | "**Repo gate**: `vp check` (0 errors), `vp run typecheck` (exit 0), …" | "**Repo gate**: `vp run check` (exit 0), …" |
| `docs/operations/platform-update.md` | l.385 to 386 | "Neither `vp check` nor typecheck catches it; the README's verification list does." | "`vp run check` does not catch it; the README's verification list does." |
| `docs/operations/prompt-prune-watchlist.md` | l.63 to 64, l.83, l.92 to 93 | "run vp check and vp run typecheck" (three prompt templates) | "run vp run check" |
| `infra/pi-patches/README.md` | l.254 | "`vp check` / `vp run typecheck` pass;" | "`vp run check` passes;" |

Gate: after these edits ``git grep -n 'vp run typecheck' -- AGENTS.md scripts/ship.ts scripts/ship.test.ts .t3code skills docs/operations infra/pi-patches`` finds nothing. Left as they are (lint §2.5): `docs/design/workstream-review-gates.md` (a dated design record), `skills/retro/signals.yaml` l.121, `apps/server/src/loom/prompt/prose.ts` l.16 (the generic word "typecheck", still true), test and fixture strings (`loomExtensionParts.test.ts` l.236, `apps/web/src/preview/fixtures.tsx` l.142, `evals/loom-handback/cases.ts` l.2602), `.cursor/rules/cursor-cloud.mdc` (upstream's). Outside the repo and not this pull's to edit: pi-craft's `platform-update` skill l.64 (a follow-up row).

None of these files is in the hand-back eval's requests (no request in the `HEAD` dump contains `vp check` or `vp run typecheck`), and only `AGENTS.md` is measured by `agentContextLimit.test.ts`.

### Left for the integration tracks (S2)
- `vp fmt` over the resolved Markdown.
- S2a: `vp run check AGENTS.md docs scripts` once installed confirms the new command runs in a Loom tree (not verified in S0), and `pnpm ship --dry-run` lists the one `vp run check` gate step.
- `vp test run apps/server/src/loom/prompt/agentContextLimit.test.ts` against the merged `AGENTS.md`. Its l.1 uses the retired `// @effect-diagnostics nodeBuiltinImport:off` suppression, which upstream replaced with `// oxlint-disable effecttsgo/node-builtin-import -- …` (target has 0 `@effect-diagnostics` comments; Loom's `evals/` and `apps/server/src/loom/prompt/` have 10 files with one). S2a rewrites it with the rest (DL-3509).
- `node apps/web/scripts/lint-plan.mjs recaps/pull18-rulings/recap.mdx` on the merge commit (S1 close, §10 `doclint`). Baseline on `origin/main` `881948a257` today: exit 0, "0 error(s), 2 warning(s)", 61,825 bytes of HTML, blocks mounted stats×1, callout×1, table×10, card×5, details×2, review-choice×5, question-form×1. The linter SSR-loads `apps/web/src/components/files/mdx-plan/` and, through `ChatMarkdown`, 666 web files, 236 of which upstream changed this week (including `components/ui` popups now mounting through `usePortalContainer()` for pop-outs), so a break is plausible; the fix is S2b's first item.

### The gate-command edits as before-and-after blocks (DL-3507; S1 lead, closing)


After the merge, `vp run typecheck` exits 1 (`Task "typecheck" not found`), and plain `vp check` and `vp lint` exit with `Unknown plugin: 'effecttsgo'`. Every gate and instruction below names one of them and becomes `vp run check` (the whole tree) or `vp run check <paths>` (part of it). Line numbers are the trial's: every file except `AGENTS.md` is Loom-only or merged unchanged, so they match `origin/main`'s too.

**Before editing model-read text, load the `llm-instruction-change` skill.** No eval case reaches any of these lines. `loom-handback` builds its requests from pi's preamble, `addendumParts`, Loom's tool definitions and the skills' `name`/`description` frontmatter (`evals/loom-handback/run.ts:219-226`). Neither the `ship` nor the `workstream-review-gate` description names a check command, and no case uses the shipper role. No other eval reads `AGENTS.md`, role bodies or skill bodies. So no eval run is due under `evals/README.md` ("Run the cases your change reaches"). The `docs` researcher's `AGENTS.md` lines (B.2) are these four, word for word.

#### Scripts (read by `pnpm ship`)

`scripts/ship.ts` l.239-250 (read by `pnpm ship`, every ship including this pull's `--merge-only`). Before:

```ts
    {
      kind: "check",
      title: "Gate: vp check",
      executable: "vp",
      args: ["check"],
    },
    {
      kind: "check",
      title: "Gate: vp run typecheck",
      executable: "vp",
      args: ["run", "typecheck"],
    },
```

After:

```ts
    {
      // Format, lint, type errors and the Effect rules in one pass (DL-3507).
      kind: "check",
      title: "Gate: vp run check",
      executable: "vp",
      args: ["run", "check"],
    },
```

`scripts/ship.test.ts` l.48-53 (a test, run by `vp test run scripts/ship.test.ts`). Before:

```ts
    // Loom's limits vs main, vp check, typecheck, the unmarked-delta sweep, the agent-context tests.
    "context-limits",
    "check",
    "check",
    "check",
    "check",
```

After:

```ts
    // Loom's limits vs main, vp run check, the unmarked-delta sweep, the agent-context tests.
    "context-limits",
    "check",
    "check",
    "check",
```

#### Model-read text

`AGENTS.md` l.7 (read by every agent session in the repo; outside the conflict). Before:

```md
- `vp check` and `vp run typecheck` must pass before considering tasks completed.
```

After:

```md
- `vp run check` must pass before considering tasks completed: format, lint, type errors and the Effect rules in one pass. Plain `vp check` and `vp lint` stop with "Unknown plugin: 'effecttsgo'".
```

`AGENTS.md` l.137-139 (trial; `origin/main` l.136-138), Loom's side of the conflict @136. B.2's row decides the rest of the hunk. Before:

```md
- Before you push, run `vp run check:changed`. It runs CI's fast checks for changed files: format, lint, knip, typecheck of affected packages and dependents, tests beside changes, and the cross-file checks those miss. CI still runs the full test suites.
- Smallest proof that the change works: `vp test run <files>` for the tests you touched (add `-t "<name>"` for big files), targeted lint and typecheck for the scope you changed, then the completion gates above.
- Use `vp run typecheck`; it caches per package. Each package runs `effect-tsgo tsrs --noEmit`, the Rust TypeScript 7 checker with Effect's diagnostics built in. There is no `typescript` package to run.
```

After:

```md
- Before you push, run `vp run check:changed`. It runs CI's fast checks for changed files: format, knip, lint and type check of the affected packages and their dependents, tests beside changes, and the cross-file checks those miss. CI still runs the full test suites.
- Smallest proof that the change works: `vp test run <files>` for the tests you touched (add `-t "<name>"` for big files), `vp run check <paths>` for the scope you changed, then the completion gates above.
- `vp run check` runs through `effect-tsgo vp`, which loads the Effect build of Oxlint; its type-aware pass reports type errors and the Effect rules (`effecttsgo/*`) with the lint rules. It is not cached, so pass paths while iterating. There is no `typescript` package to run.
```

`.t3code/roles/shipper.md` l.1 (the shipper role's overlay, read by every shipper child), one clause in a long line. Before:

```md
… (merging a branch that carries a merge commit, else rebasing), gates on `vp check` / `vp run typecheck`, pushes, opens and merges the PR, …
```

After:

```md
… (merging a branch that carries a merge commit, else rebasing), gates on `vp run check`, pushes, opens and merges the PR, …
```

`skills/ship/SKILL.md` l.23-25 (read by any agent shipping in this repo). Before:

```md
else a rebase; nothing when it already contains main), runs the gate (`vp check`, `vp run typecheck`, the
unmarked-delta sweep), pushes, opens the PR into `main`, merges, confirms the
```

After:

```md
else a rebase; nothing when it already contains main), runs the gate (`vp run check`, the
unmarked-delta sweep), pushes, opens the PR into `main`, merges, confirms the
```

`skills/workstream-review-gate/SKILL.md` l.56-57 (read by every review-gate reviewer). Before:

```md
If you fixed anything, you MUST re-run project verification (`vp check`,
`vp run typecheck`) before submitting, and submit `fixed_inline` — not
```

After:

```md
If you fixed anything, you MUST re-run project verification (`vp run check`)
before submitting, and submit `fixed_inline` — not
```

#### Operations docs (read by agents following them, and by people)

| File:line | Read by | Before | After |
|---|---|---|---|
| `docs/operations/shipping.md` l.73 | the `ship` skill points here; shippers, people | `` `vp check` and `vp run typecheck` must pass on the branch caught up with `` | `` `vp run check` must pass on the branch caught up with `` |
| `docs/operations/shipping.md` l.103-104 | same | `` 4. Runs the gate: the agent-context limits against `origin/main`'s, `vp check`, `` / `` `vp run typecheck`, the unmarked-delta sweep, the agent-context tests. `` | `` 4. Runs the gate: the agent-context limits against `origin/main`'s, `vp run check`, `` / `` the unmarked-delta sweep, the agent-context tests. `` |
| `docs/operations/platform-update.md` l.333 | the `platform-update` skill's runbook | `` **Repo gate**: `vp check` (0 errors), `vp run typecheck` (exit 0), `` | `` **Repo gate**: `vp run check` (exit 0), `` |
| `docs/operations/platform-update.md` l.385-386 | same | `` `packageOverrides` entry in `third-party-licenses.config.json`. Neither `` / `` `vp check` nor typecheck catches it; the README's verification list does. `` | `` `packageOverrides` entry in `third-party-licenses.config.json`. `vp run check` `` / `` does not catch it; the README's verification list does. `` |
| `docs/operations/prompt-prune-watchlist.md` l.63-64 | the scheduled prompt templates it holds (model) | `wording review (a GPT reviewer if the text is for Claude readers), run vp check and` / `vp run typecheck, and ship through the guarded ship flow. Report the before/after` | `wording review (a GPT reviewer if the text is for Claude readers), run vp run check,` / `and ship through the guarded ship flow. Report the before/after` |
| `docs/operations/prompt-prune-watchlist.md` l.83 | same | `wording review, run vp check and vp run typecheck, and ship through the guarded flow.` | `wording review, run vp run check, and ship through the guarded flow.` |
| `docs/operations/prompt-prune-watchlist.md` l.92-93 | same | `watch-list page but add a line saying the prune was reverted and why. Run vp check and` / `vp run typecheck, ship through the guarded flow. The pre-prune text is f773653414 if the` | `watch-list page but add a line saying the prune was reverted and why. Run vp run check,` / `ship through the guarded flow. The pre-prune text is f773653414 if the` |
| `infra/pi-patches/README.md` l.212 | the platform-update agent, which follows this README top to bottom | ``restore those, then `vp check --fix` the YAML.`` | ``restore those, then `vp fmt pnpm-workspace.yaml`.`` (`vp check --fix` now fails at config load too; the YAML only needs formatting) |
| `infra/pi-patches/README.md` l.254 | same | `` `vp check` / `vp run typecheck` pass; `` | `` `vp run check` passes; `` |

`docs/operations/00_development.md` l.75-76 is inside the conflict @74 and belongs to B.2's row: upstream's two bullets with Loom's `<!-- loom: i18n step off in check:changed (DL-2416) -->` marker, and "i18n catalogs" dropped.

#### Left as they are

| File:line | Why |
|---|---|
| `docs/design/workstream-review-gates.md` l.665, l.741 | a design record quoting the skill as it was |
| `skills/retro/signals.yaml` l.121 | a detector description (retired 2026-11-02); "vp check" is a phrase it matched |
| `apps/server/src/loom/prompt/prose.ts` l.16 | the bare word "typecheck" in the setup-state sentence, still true |
| `apps/server/src/provider/Drivers/Pi/loomExtensionParts/loomExtensionParts.test.ts` l.236, l.833-859 | sample command strings for the search guard and the heredoc test |
| `apps/server/src/loom/prompt/roleOverlay.test.ts` l.181 | a comment about formatting, still true of `vp fmt` |
| `apps/web/src/preview/fixtures.tsx` l.142 | link-detection fixture text |
| `evals/loom-handback/cases.ts` l.2602 | a fixture project's own command |
| `knip.jsonc` l.142 | still true: marketing's `typecheck` task is the one left |
| `.cursor/rules/cursor-cloud.mdc` l.15, l.20-21; `apps/mobile-nitro/**`; `apps/server/scripts/migrate-dev-db.test.ts`; `apps/server/src/git/GitManager.test.ts`; `apps/web/src/components/settings/useProjectScriptSettings.browser.test.tsx` | upstream's files; the strings are fixtures or upstream's own text |
| `plans/**`, `recaps/**`, `explainers/**`, `docs/upstream-sync/**` | dated records, frozen |

Check after editing (expect only the "Left as they are" rows): `git grep -n -E 'vp run typecheck|`vp check`|vp check[ ,]|vp check --fix|\bvp lint\b' -- . ':!.repos' ':!docs/upstream-sync' ':!plans' ':!recaps' ':!explainers' ':!*.ndjson'`.

#### Outside the repo (follow-up, not edited by this pull)

- `~/pi-craft/plugins/pi-craft/skills/platform-update/SKILL.md` l.64: "Run `vp check`, `vp run typecheck` and the unmarked-hunk sweep" becomes "Run `vp run check` and the unmarked-hunk sweep". A pi-craft PR after the deploy.
- `~/.pi/agent`: no hit. Its skills are symlinks into `~/loom-releases/current/skills/`, which the deploy refreshes from this repo's `skills/`.
