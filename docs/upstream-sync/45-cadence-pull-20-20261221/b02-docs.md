## Appendix B.2: docs, `AGENTS.md` and evals (4 files, 5 hunks, 21 `loom:` lines)

Read with §7 (the rules), §8 (the rulings) and the cross-zone table in §7.3. Written from a read of both sides of every hunk in the trial merge; "@line" numbers are lines of the mid-merge trial file and move as hunks resolve. A row marked "reads" in the last column is on Gate 1's list. **Owner: S1 lead, closing** (all four paths; DL-4044). The one edit outside the zone that its research found, `withContextSources` (DL-4043), is the **S1 core lane**'s. Gate 1 `reads` rows: 1 (a hunk row; no unmarked edit is a read).

Small and mechanical, with one trap. `AGENTS.md` resolves to `HEAD`'s text exactly, with no line from upstream: this week upstream changed six lines of it, all in "Hit every surface", "Where code lives" and its area table, and every one is policy for upstream's own review flow or a pointer into the table Loom cut in #726 (§8.2 **`AGENTS.md` (amended, #726)**, R40; Carl's DL-3813 lean toward a shorter file; DL-4044). The trap is outside the markers: upstream's rewrite of the "Hit every surface" lead-in (#61098, `57313e34df5`) merged **silently** at trial l.98, telling Loom agents to "fill in the PR's **Surfaces** section (the `Surface Parity` review check reads it)". Loom's PRs go out through `pnpm ship --body` (`scripts/ship.ts` l.198, l.273), so the template's new Surfaces section never reaches them, and no Macroscope or `Surface Parity` check runs on QuinRiva/loom (the checks on #726 are GitHub Actions only). Resolving only the two hunks would keep that line; `git show HEAD:AGENTS.md > AGENTS.md` drops it with the rest. After the merge `git diff HEAD~1 -- AGENTS.md` is **empty**. Gate 1 reads `AGENTS.md`. The other three files are unions with no meaning at stake.

### Paths in this zone
- `AGENTS.md` · 2 hunks · 6 `loom:` lines · c@100:8/10 c@198:6/29 (plus the silent line at l.98)
- `docs/user/providers-claude.md` · 1 hunk · 2 `loom:` lines · c@32:1/2
- `docs/user/source-control.md` · 1 hunk · 10 `loom:` lines · c@191:2/2
- `evals/README.md` · 1 hunk · 3 `loom:` lines · c@7:13/9

### Per-hunk doctrine

#### `AGENTS.md` (2 hunks, 6 `loom:` lines)
Upstream's one commit this week is #61098 (`57313e34df5`, "review PRs for changes that skip a client or agent surface"), which also adds `.github/pull_request_template.md`'s **Surfaces** section, `.macroscope/check-run-agents/surface-parity.md`, a `.coderabbit.config.ts` rule and `docs/internals/18_client-parity.md` (all merged clean; Loom has no delta in any). Its six `AGENTS.md` changes, one by one:

| Upstream change (`git diff $B $U -- AGENTS.md`) | Take or leave | Why |
| --- | --- | --- |
| Lead-in: "Before calling any feature or fix done, walk this list and fill in the PR's **Surfaces** section (the `Surface Parity` review check reads it)" (silent, trial l.98) | leave | Names a PR section `pnpm ship` never sends and a check Loom does not run. Loom's lead-in (base text) asks the agent to say which entries applied, which is the job the list does here |
| **Clients**: every feature ships on web, desktop, `apps/mobile` and `apps/mobile-nitro` in the same PR, exceptions only per `18_client-parity.md`; core shortcuts on both mobile clients | leave | Policy for upstream's repo. Loom does not maintain `apps/mobile-nitro` (Loom's "Where code lives" calls it "upstream's Nitro UI mobile client"); taking it would bind every Loom PR to Nitro edits |
| New **Shared logic** bullet: non-rendering logic goes in `packages/client-runtime`, fix every copy | leave | Loom's **Clients** line already says "Shared logic lives in `packages/client-runtime`". The search-every-copy rule is new policy; a candidate for the trims goal's evals, not for a merge (follow-up) |
| **Agents**: "A new field on a user command reaches the matching MCP tool's input too." | leave | Policy; Loom's own **Agents** line (service method reachable by MCP tools) carries the intent |
| "Where code lives": `apps/mobile-nitro` "will supersede" `apps/mobile` | leave | Upstream's roadmap; Loom's mobile client is `apps/mobile` |
| Area table: new row for `18_client-parity.md` | leave | Loom cut the area table in #726; the page merges in, unlinked |

No command or path Loom's text names moved: every one of its links and code-span paths resolves in the trial tree (checked by script, below), `vp run check`, `check:changed`, `dev:seed`, `migrate-dev-db` (with `--base-dir`, `--root`, `--projects`, `--threads-per-project`), `lint:mobile`, `sync:repos` and `mobile:install` are scripts on the right side, `node apps/server/src/bin.ts pair` still exists (`apps/server/src/cli/pair.ts`), `OrchestrationEffectWorkerV2` keeps its name at `$U` (`apps/server/src/orchestration-v2/EffectWorker.ts` l.833; #55591 dropped "V2" from adapter names only), and the three lint rules named are in `$U`'s `vite.config.ts`. Upstream's move of `stories/` and `testkit/` to the `apps/server` root (#55708) reaches `docs/internals/15_testing.md` (a new "Server test layout" section, merged clean), not `AGENTS.md`, which names neither path. **Resolve the whole file in one step:** `git show HEAD:AGENTS.md > AGENTS.md`.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @100 | 8/10c | #61098 | Loom's eight "Hit every surface" bullets (Entry points, Clients, Providers "Loom runs pi", Agents, Contracts, Reverse states, Connection modes, Docs) | model-read text: `HEAD` (§8.2 **`AGENTS.md` (amended, #726)**; DL-4044) | Loom's eight lines; upstream's ten (including its Languages bullet, declined since pull 18) not taken. **And** the lead-in at l.98, outside the markers, goes back to `HEAD`'s: ``The most common defect in this repo is a change that works on the path you tested and is missing everywhere else. Before calling frontend work done, walk this list and say which entries applied:``. Both come from `git show HEAD:AGENTS.md > AGENTS.md` | reads |
| 2 @198 | 6/29c | #61098 (one line), the rest base | Loom's six "Where code lives" lines | model-read text: `HEAD` | Loom's six lines; upstream's six bullets and its "Internal docs by area" table (Loom cut it in #726) not taken. Taking upstream's side by mistake adds about 3 KB and fails `agentContextLimit.test.ts`, so a wrong pick here does not pass silently | no |

**Before and after** (the only text a cold coder needs; `HEAD` is the merge's first parent, Loom's `origin/main`).

Trial l.98, outside the conflict. Before:

```md
The most common defect in this repo is a change that works on the path you tested and is missing everywhere else. Before calling any feature or fix done, walk this list and fill in the PR's **Surfaces** section (the `Surface Parity` review check reads it):
```

After:

```md
The most common defect in this repo is a change that works on the path you tested and is missing everywhere else. Before calling frontend work done, walk this list and say which entries applied:
```

Hunk 1 @100, after (Loom's side as it stands):

```md
- **Entry points.** A behaviour reachable from the chat view is usually also reachable from Settings, the command palette, and a keybinding. Fixing one is not fixing the feature.
- **Clients.** Web, desktop (wraps web, adds Electron shell/IPC), and mobile (React Native, separate navigation). Shared logic lives in `packages/client-runtime`.
- **Providers.** Loom runs pi; the other adapters stay as upstream ships them and are not maintained or verified here. A provider-shaped feature is built for pi and left working, or explicitly unsupported, for the rest.
- **Agents.** A capability a user can trigger is usually one an agent should reach through MCP tools, and scheduled tasks run the same paths. That only works when it is a service method, not handler code.
- **Contracts.** Anything crossing the wire is typed in `packages/contracts`. Change the schema and the server, web, mobile, and desktop all follow.
- **Reverse states.** If you added a way in, add the way out and the way to see it. Snooze needs unsnooze. Close needs reopen. A one-way door is a bug.
- **Connection modes.** Local, remote/relay, and tunnel behave differently. Multi-device and multi-environment cases are real.
- **Docs.** Check whether the change makes existing guidance inaccurate. Apply the [documentation rules](#documentation) before adding anything.
```

Hunk 2 @198, after (Loom's side as it stands; no table follows, the next line is the blank line before `## Taste`):

```md
- `apps/server` - WebSocket, orchestration, providers, checkpointing. Effect-heavy: read [Effect services](docs/internals/02_effect-services.md) before adding server code, and `.repos/effect/LLMS.md` for the Effect library itself.
- `apps/web` - React/Vite UI. `apps/desktop` wraps it, `apps/mobile` is React Native, `apps/mobile-nitro` is upstream's Nitro UI mobile client, `apps/marketing` is the site.
- `packages/contracts` - Effect/Schema contracts plus small derived helpers. No heavy runtime logic.
- `packages/shared` - shared runtime utils, subpath exports, no barrel.
- `packages/client-runtime` - client code shared by web and mobile.
- `.repos/` - vendored read-only references. Prefer their patterns over invented ones. Never edit or import from them. Sync with `vpr sync:repos` when bumping the matching dependency. If it is missing (sparse checkout), read a file with `git show origin/main:.repos/<path>`.
```

**If #727 or #681 lands before S1:** `HEAD` already carries their `AGENTS.md` lines (#727 swaps two Verifying bullets for the test keep-bar line, 25,979 bytes; #681 adds `--base-dir` to two Dev-servers lines). The resolution is unchanged: `HEAD`'s text.

**Gate check:** `git diff HEAD -- AGENTS.md` is empty before the commit (`git diff HEAD~1 -- AGENTS.md` empty after it); `grep -c '^<<<<<<<\|^>>>>>>>' AGENTS.md` is 0; `grep -c 'Surface Parity' AGENTS.md` is 0. Size: 25,998 bytes (unchanged; built and compared in `.artifacts/pull20-measure/scratch/docs/AGENTS.resolved.md`), under `agentsMdBytes` 27,082 in `apps/server/src/loom/prompt/agentContextLimits.json`, which `apps/server/src/loom/prompt/agentContextLimit.test.ts` enforces. Upstream's `apps/server/src/provider/agentContextBudget.json` does not measure `AGENTS.md` (its keys are `claudeSystemAppendBytes`, `codexAdditionalContextBytes`, `mcpToolListJsonBytes`; S2a re-measures it as DL-3677 did). `AGENTS.md` is on `docs/upstream-sync/unmarkedsweep.allow` (l.18) as Loom-owned prose, so the reverted lead-in needs no marker.

#### `docs/user/providers-claude.md` (1 hunk, 2 `loom:` lines)
#56224 (`3896b36e4fe`, "respect background compaction opt-outs") adds a **Background compaction** bullet for the Labs setting. Loom's side is the base **Manual compaction** line plus its context-meter sentence (`<!-- loom: meter on by default -->`).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @32 | 1/2c | #56224 | **Manual compaction** with Loom's meter sentence and marker | U | Upstream's **Background compaction** line first, then Loom's **Manual compaction** line as it is; upstream's bare **Manual compaction** line is dropped (Loom's is that line plus its sentence). The page then differs from `HEAD` by exactly upstream's one added line. The anchor Loom's line links (`./composer.md#commands-and-skills`) is still a heading in the merged `composer.md` (l.166) | no |

**Gate check:** `grep -c loom docs/user/providers-claude.md` is 2; `git diff HEAD -- docs/user/providers-claude.md` is one added line.

#### `docs/user/source-control.md` (1 hunk, 10 `loom:` lines)
#59386 (`ebb97af1530`, "wake PR watches when CI finishes without a host event") rewrites the **Watch / babysit a PR** bullet (2-minute checks, plus 30-second polling of running checks on hosts like Forgejo). Loom's side changes the bullet before it, **Agent PR tools**, with the DL-2418 sentence (Loom's agents work PRs with `gh`, and upstream's PR tools are withheld); its Watch line is base text. Six other upstream PRs changed this page and merged clean: **Several GitHub accounts** (#21583), **Bitbucket tokens** and Pipelines scopes (#58527, #52947), **Show Git actions** hidden by default with a push Cancel (#57973), GitLab private-project media (#23501), TanStack Source out of private beta (#55968), and the `T3CODE_GIT_PRESERVE_ASKPASS` troubleshooting line (#24105). Every Loom-added line survives (checked line by line).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @191 | 2/2c | #59386 | **Agent PR tools** plus `<!-- loom: upstream PR tools withheld (DL-2418) -->` and its sentence; base **Watch / babysit** line | U | Loom's **Agent PR tools** line, then upstream's **Watch / babysit a PR** line. The sub-bullets after it (merged; Loom's DL-471 line at l.199) stay | no |

**Gate check:** `grep -c loom docs/user/source-control.md` is 10. Feature truth: **Show Git actions** describes #57973 as merged; if B.6 or B.7 withholds it, that section and the two `[Git actions](#show-git-actions)` links go with it.

#### `evals/README.md` (1 hunk, 3 `loom:` lines)
#57418 (`08f223aee23`, "keep PR watch updates out of Tab suggestions") adds the `prompt-suggestions` eval (`evals/prompt-suggestions/`, its `package.json` script and a row in this table; the directory and script merge clean). Loom's side is the table re-padded for its three rows (`explainer-density`, `loom-handback`, `review-adjudication`) and their marker. Loom's **Cost** section (its own rule, `recaps/eval-full-run-rule/recap.mdx`) and add-an-eval step 4 merge clean.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @7 | 13/9c | #57418 | Loom's 11-line table (header, rule, nine rows), blank line, marker | U | Loom's 13 lines with upstream's row inserted after `pr-content`, padded to Loom's column widths, exactly: ``| [prompt-suggestions](prompt-suggestions/)   | Whether Tab predicts a human follow-up and stays quiet during routine PR updates.                            |`` | no |

**Gate check:** `grep -c loom evals/README.md` is 6 (3 in the hunk, 3 below it); the table has ten rows; `vp fmt evals/README.md` leaves it unchanged.

### Silently merged files in this zone Gate 2 should read
- `AGENTS.md` l.98 (above): the one silent change to model-read text in the zone. Resolved by taking `HEAD`'s file.
- Upstream's other model-read text this week: no `.agents/skills/*/SKILL.md` changed, `CLAUDE.md` is the same blob at `$B`, `$U` and `origin/main`, upstream has no `.t3code/roles/`. Of the `docs/internals/` pages `AGENTS.md` links, `15_testing.md` gains "Server test layout" (#55708, #55682: `apps/server/stories/`, `replays/`, `benchmarks/`, `testkit/`) and `01_architecture.md` two sentences on effect-worker lanes (#57401); `02_effect-services.md` and `10_web-ui.md` are unchanged; `glossary.md` is Loom-only. None has a Loom line, and none contradicts Loom's instructions. `docs/internals/18_client-parity.md`, `.github/pull_request_template.md`'s Surfaces section, `.macroscope/check-run-agents/surface-parity.md` and `.coderabbit.config.ts` merge in inert for Loom (unlinked from `AGENTS.md`; not read by `pnpm ship` or any check on Loom's repo).
- The seven `docs/` files with a `loom` line in `silent-overlap.md`: every Loom-added line of each is in the trial verbatim. Meaning:
  - `docs/operations/00_development.md`: adds "Measure history reads locally" (#55675) and an ACP v2 replay paragraph; Loom's three markers intact.
  - `docs/user/composer.md`: adds `/fork` ("opens a new thread with the conversation through the last completed agent reply", l.174), `:skill-name` text expansion, and suggested next prompt "for providers that support it" (#55495 adds Pi). `/fork` is taken as shipped (DL-4049, which closes DL-3818), so the line stays. Loom's context-meter line (l.178) intact.
  - `docs/user/keybindings.md`: effort-step, turn-jump, read-toggle and Ctrl+Tab lines (DL-3786: take); Loom's Files-view marker intact.
  - `docs/user/remote-access.md`: T3 Connect join notifications and moving a **No project** thread (#59012); Loom's cross-machine threads section (l.109) intact beside it.
  - `docs/user/thread-sidebar.md`: upstream's thread-group and sidebar paragraphs; their truth follows B.6 to B.8.
  - `docs/user/tools.md`: mobile Settings → Tools, Claude command servers started on first use (#59040), per-project server view. Loom's "`t3_mcp_server_update` withheld" sentence (l.6) still stands beside the base "Ask an agent to add a server for one project only" (l.119), which was base text last pull too.
  - `docs/user/usage.md`: cache savings and the `t3 usage` CLI (#13920); Loom's hub-login marker intact.
- `evals/package.json`: gains upstream's `prompt-suggestions` script; Loom's `loom-handback`, `loom-handback:regrade` and `explainer-density` scripts intact.

### Unmarked files S1 must edit
None in this zone: `AGENTS.md`'s l.98 is handled by the whole-file resolution (DL-4044). One edit this zone's research found belongs to the **S1 core lane** (DL-4043; Gate 2s reads it): `apps/server/src/orchestration-v2/ContextHandoffService.ts` `withContextSources` (trial l.434 to 466, merged silently from #55802 and #58239) appends `[Reply …: t3_thread_read(…)]` and `[Thread …: t3_thread_read(…)]` to handed-off user messages that carry Reply or thread chips, a call Loom withholds from pi (the regression QuinRiva/loom#599 fixed at four other sites, each marked `// loom: … Loom threads lack t3_thread_read`, e.g. `ContextHandoffDelivery.ts` l.73 and l.80). No hand-back eval case reaches it (its `handoff-` cases call `historicalMessage` directly, not through `withContextSources`). The edit: the recipe is dropped, marked, from the two lines that add it (trial l.456 and l.461), in the form of the four existing sites; B.3 has the lines. Not an early return: the code after it would be unreachable, which lint rejects.

### Left for the integration tracks (S2)
- `vp fmt` over the three resolved Markdown files (no change expected).
- S2a: `vp test run apps/server/src/loom/prompt/agentContextLimit.test.ts` against the merged `AGENTS.md` (25,998 of 27,082 bytes).
- S2a: `evals/prompt-suggestions/run.test.ts` and the eval's type check come in with `evals` in S2a's `vp run check` scope.
- The document linter: the **S1 lead, closing** runs `node apps/web/scripts/lint-plan.mjs recaps/pull19-rulings/recap.mdx` on the merge commit (baseline on `origin/main` `afeeac241a2`, run in S0: exit 0, "0 error(s), 1 warning(s)", 89,013 bytes of HTML, about 6 s). If it exits 0, nothing waits on it. If it fails, **S2b** fixes it as its first item, and the hand-back eval waits for that fix, because its 13 document cases run the same linter while their requests are built (`skills/mdx-doc-core/scripts/lint-doc.sh`).
- The hand-back eval itself (DL-4045) runs after S3; its row and `eval-summary.md` header are in the runbook's sequencing table.

### Commands that verify this file (run once in S0)

```sh
B=349fb6fb16e912613cc789b375b16a283e10d3db U=a2c6aa2394b46c8830c8734fe9123af3617a30bf T=/home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-pull20-trial
git diff $B $U -- AGENTS.md                      # upstream's six changes
git -C $T show HEAD:AGENTS.md | diff - <(git show origin/main:AGENTS.md) && echo same   # the resolution is HEAD
git show HEAD:AGENTS.md | wc -c                  # 25998
python3 docs/upstream-sync/45-cadence-pull-20-20261221/tools/peek.py $T AGENTS.md 60
```
