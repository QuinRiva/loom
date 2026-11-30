## Appendix B.2: docs and `AGENTS.md` (15 files, 23 hunks, 44 `loom:` lines)

Read with §7 (the rules), §8 (the rulings) and the cross-zone table in §7.3. Written from a read of both sides of every hunk in the trial merge; "@line" numbers are lines of the mid-merge trial file and move as hunks resolve. A row marked "reads" in the last column is on Gate 1's list.

Two upstream PRs make this zone: **#41330** ("prune internal and operations docs and enforce them in review", 101 files) renamed `docs/internals/*` and `docs/operations/*` to numbered files (`00_glossary.md`, `01_architecture.md`, `02_effect-services.md`, `10_web-ui.md`, `00_development.md`, `04_observability.md`, …), deleted 49 docs including all of `docs/orchestration-v2/`, and rewrote `AGENTS.md`; **#43206** (user-docs copy pass) compressed most of `docs/user/` into bullet lists. Loom's lines in the user docs are re-applied onto #43206's shape (Rule D); `AGENTS.md` and `README.md` stay Loom's (pull 16 §8.2). The 44 `loom:` lines are 37 inside the 23 hunks plus 7 in the three files upstream deleted.

### Paths in this zone
- `AGENTS.md` · 7 hunks · 13 `loom:` lines · [3/1c] [24/15c] [8/9c] [59/14c] [5/7c] [9/2c] [6/0o]
- `README.md` · 3 hunks · 2 `loom:` lines · [1/7c] [1/17c] [1/21c]
- `docs/README.md` · 2 hunks · 2 `loom:` lines · [29/26c] [34/29c]
- `docs/user/composer.md` · 2 hunks · 2 `loom:` lines · [26/6c] [49/4c]
- `docs/user/keybindings.md` · 1 hunk · 1 `loom:` line · [37/2c]
- `docs/user/providers-acp.md` · 1 hunk · 1 `loom:` line · [53/4c]
- `docs/user/providers-claude.md` · 2 hunks · 2 `loom:` lines · [4/1A] [70/1c]
- `docs/user/providers-pi.md` · 1 hunk · 1 `loom:` line · [14/3c]
- `docs/user/source-control.md` · 1 hunk · 7 `loom:` lines · [134/1c]
- `docs/user/thread-sidebar.md` · 1 hunk · 1 `loom:` line · [38/2c]
- `docs/user/usage.md` · 1 hunk · 3 `loom:` lines · [29/1c]
- `evals/README.md` · 1 hunk · 2 `loom:` lines · [11/8c]
- `docs/internals/glossary.md` · UD (deleted upstream) · 2 `loom:` lines
- `docs/operations/development.md` · UD · 2 `loom:` lines
- `docs/operations/observability.md` · UD · 3 `loom:` lines

### Per-hunk doctrine

#### `AGENTS.md` (7 hunks, 13 `loom:` lines)
#41330 rewrote upstream's file into a short policy page that points at the numbered internals docs, with an "Internal docs by area" table whose rows "code review enforces"; #41898 added a trademark paragraph. Every hunk is Loom's (standing ruling). **The bigger trap is outside the markers**: 40-odd upstream lines merged silently into text Loom carries from the base (see after the table). Resolve the whole file in one step: write `git show HEAD:AGENTS.md` over it, then make the five path edits listed below and nothing else.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @21 | 3/1c | #41898 "T3 Code is truly open… see TRADEMARK.md" | Merge authority per project (`.t3code/ship.json`, Loom's is `agent`) | take Loom | Loom's 3 lines | no |
| 2 @77 | 24/15c | #41330 intro, Terminology (links `00_glossary.md`), upstream's rules 1 and 2 | Fork notes (Pi-first, sync doctrine, mark every hunk, never `git stash`) and Loom's rules 1 and 2 (`pgrep-self-match`, live cockpit database) | take Loom | Loom's 24 lines | no |
| 3 @125 | 8/9c | #41330 compressed "Hit every surface", adds the **Languages** bullet | Loom's 8 bullets ("Loom runs pi" Providers bullet) | take Loom | Loom's 8 lines. The Languages bullet stays out (pull 16 §5.1, DL-2023: Loom's screens are not translated) | no |
| 4 @148 | 59/14c | #41330 replaces dev-server, test-data and verifying text with pointers to `00_development.md` and `15_testing.md`; adds "**Do not run repo-wide checks** (`vp check`, …) unless asked, CI owns the full suite" and `.t3/setup-running` markers | Loom's Dev servers, Test data and Verifying sections (setup state file, port-scoped dev home, `$T3CODE_HOME` source, test rules) | take Loom | Loom's 59 lines, with one path edit: `docs/operations/development.md#reusable-dev-credential` becomes `docs/operations/00_development.md#reusable-dev-credential` (same anchor exists there). Upstream's "do not run `vp check`" contradicts Loom's completion gate (Loom's GitHub CI cancels every run): not taken | reads |
| 5 @231 | 5/7c | #41330: "Never make a PR unless asked", forge-mirror line, babysit by `watch_pull_request` | Loom's 5 PR lines (DL-1416: Loom ships its own PRs) | take Loom | Loom's 5 lines | no |
| 6 @260 | 9/2c | #41330: "Do not commit implementation plans, research notes…" | `<!-- loom: plans are committed history -->` bullet, tracking bullets, How it works paragraph | take Loom | Loom's 9 lines, with one path edit: `docs/internals/overview.md` becomes `docs/internals/01_architecture.md`. `docs/internals/glossary.md` stays (it remains Loom's file, see the glossary row) | reads |
| 7 @318 | 6/0o | #41330 deleted "Additional tips" and moved the security line into Taste | Loom's Additional tips (computer use, security, `SECURITY.md`) | take Loom (an `o` hunk that is an upstream deletion of a section Loom keeps on purpose) | Loom's 6 lines | no |

**Silently merged into `AGENTS.md` (all reverted by writing HEAD's file):** the heading "## Dev servers" renamed "## Dev servers and test data" (it would sit above Loom's own "## Test data"); the evals paragraph reworded; the Documentation bullets rewritten with new policy ("do not enumerate … constants, timeouts, or migration numbers"); "Where code lives" compressed, plus the 20-line "Internal docs by area" table ("Read the matching doc before changing code in that area; code review enforces them", untrue in Loom, which runs no CodeRabbit); Taste compressed (drops the `Effect.fnUntraced` guidance and the comment rules' detail); and upstream's security line added to Taste, which duplicates Loom's Additional tips. None is a fact Loom lacks; together they change the model-read text every Loom agent gets, which a pull does not do. The facts in them are the five renamed paths, which the edits below carry.

**The five path edits (and only these):**
- Dev servers bullet "To reuse web dev auth": `docs/operations/development.md#reusable-dev-credential` → `docs/operations/00_development.md#reusable-dev-credential`
- How it works: `docs/internals/overview.md` → `docs/internals/01_architecture.md`
- Where code lives, `apps/server`: `docs/internals/effect-services.md` → `docs/internals/02_effect-services.md`
- Taste, "Server features are services": `docs/internals/effect-services.md` → `docs/internals/02_effect-services.md`
- Taste, `components/ui`: `docs/internals/web-ui.md` → `docs/internals/10_web-ui.md`

Gate check: `git diff HEAD -- AGENTS.md` shows exactly these five changed lines.

#### `README.md` (3 hunks, 2 `loom:` lines)
#35170's hero and install rewrite continues; #41898 adds "Trademarks and forks". Loom's file: Loom's side in all three. Nothing merged silently (the Loom-side resolution equals `HEAD`).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @17 | 1/7c | #35170 feature bullets | "## What Loom adds" heading | take Loom | Loom's line | no |
| 2 @95 | 1/17c | #35170 phone, sign-in, "what are you selling me" | "Staying in sync with upstream" paragraph | take Loom | Loom's line | no |
| 3 @125 | 1/21c | #41898 contributing list, License, "Trademarks and forks" | "MIT licensed, as is T3 Code." | take Loom | Loom's line. Outside the markers, two path edits: "Running it" `./docs/operations/development.md` → `./docs/operations/00_development.md` (link text too), and "Documentation" `./docs/internals/overview.md` → `./docs/internals/01_architecture.md` (link text too) | no |

#### `docs/README.md` (2 hunks, 2 `loom:` lines)
#41330 renumbered the internals and runbook lists; #43206 regrouped the user-guide index and added `docs/user/README.md`.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @5 | 29/26c | #43206 grouped index (Essentials, Workspace tools, Remote, Providers) | Base list plus `[Querying a plan or recap](./user/plan-queries.md) <!-- loom: query threads -->` | D | Upstream's 26 lines; add Loom's plan-queries line as the last bullet of "### Essentials", marker kept | no |
| 2 @76 | 34/29c | #41330 numbered Internals and Runbooks lists | Base lists (17 links to deleted docs) plus 3 Loom architecture/sync links and the Shipping runbook | D | Upstream's 29 lines. After the Internals list add, under one `<!-- loom: Loom's own docs -->` line: `- [Loom glossary](./internals/glossary.md)`, `- [Loom UI state conventions](./architecture/loom-ui-state-tiers.md)`, `- [Checkpointing and your git state](./architecture/checkpoint-git-isolation.md)`, `- [Upstream sync doctrine](./upstream-sync/)`. At the end of Runbooks add `- [Shipping (branch → PR → merge)](./operations/shipping.md) <!-- loom: -->`. Every base link on Loom's side points at a deleted file: drop them | no |

Silently merged: the "Start with the development runbook" and "Internal docs preserve…" paragraphs take upstream's text (now `00_development.md` and `TRADEMARK.md`); keep.

#### `docs/user/composer.md` (2 hunks, 2 `loom:` lines)
#43206 turned the "Commands and skills" and "Context in your message" prose into bullets; the `#commands-and-skills` anchor that three provider docs link to survives.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @136 | 26/6c | #43206 | Base prose plus the context-meter paragraph (`<!-- loom: meter on by default -->`, DL-2411: the ring stays) | D | Upstream's 6 bullets, with one marked bullet inserted before the last ("Turn on … Context window"): `- <!-- loom: meter on by default --> On web and desktop the context meter beside the composer shows context usage. It is on by default (turn off **Context meter** under **Settings → Maintenance → Background activity**), appears once the provider reports usage, and offers **Compact context** when the provider supports compaction.` Keeping upstream's Context-window bullet also closes issue #604 item 7 | no |
| 2 @185 | 49/4c | #43206 | Base prose plus the `!` thread search sentence (`<!-- loom: the \`!\` thread search (DL-750) -->`) | D | Upstream's 4 bullets; append to the end of the **Threads (`@`)** bullet: ` <!-- loom: the \`!\` thread search (DL-750) --> On web and desktop, \`!\` searches threads only and its query can span several words, so \`!review the parser\` finds "Review the parser"; Escape closes the list.` | no |

#### `docs/user/keybindings.md` (1 hunk, 1 `loom:` line)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @43 | 37/2c | #43206 folds "Find in a diff" into a new "## Find" list and iPad/Android into two bullets | Base "Find in a diff", iPad, Android prose plus Loom's "## Move between changes in a file" section (`<!-- loom: change navigation in the Files view -->`) | D | Upstream's 2 bullets. Loom's section (heading, marker, its 3-line paragraph, verbatim) goes **above** the "## Hardware keyboards on iPad and Android" heading, which sits just outside the conflict: move that heading below Loom's section | no |

#### `docs/user/providers-acp.md` (1 hunk, 1 `loom:` line)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @28 | 53/4c | #43206 compresses sign-in, models, commands, native sessions into 4 bullets | Base prose; one Loom sentence correcting where ACP context usage shows ("meter on by default") | take upstream | Upstream's 4 bullets. The sentence Loom's line corrected is gone, so the correction has no host; the meter is documented in `composer.md`. Drop Loom's line (one `loom:` line removed, named here) | no |

#### `docs/user/providers-claude.md` (2 hunks, 2 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @29 | 4/1A | #43206 "Compact long conversations" as bullets | `/compact` paragraph with the meter's **Compact context** (`<!-- loom: meter on by default -->`) | D | Upstream's heading line ("## Steering, usage limits, and tasks") stays where it is. Append to the **Manual compaction** bullet above it: ` <!-- loom: meter on by default --> Web and desktop also offer **Compact context** from the context meter, which is on by default; see [commands and skills](./composer.md#commands-and-skills) to turn it off.` | no |
| 2 @62 | 70/1c | #43206 shortens "OpenRouter and local routers" to one table and one line | Base OpenRouter and "Other routers" prose (with an unmarked Loom "not in `Launch arguments`" tweak) plus Loom's "## View limits for a pooled Claude router" section (`<!-- loom: pooled-subscription usage sources -->`) | D | Upstream's line, then Loom's pooled-router section verbatim from its marker to "…readable by the server." The unmarked tweak goes with the base paragraph it edited | no |

#### `docs/user/providers-pi.md` (1 hunk, 1 `loom:` line)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @31 | 14/3c | #43206 Troubleshooting as 3 labelled bullets | Base bullets plus the meter bullet (`<!-- loom: meter on by default -->`) | D | Upstream's 3 bullets; append to the **Context window** bullet: ` <!-- loom: meter on by default --> The composer's context meter shows the same usage and is on by default; see [commands and skills](./composer.md#commands-and-skills).` (Pi is Loom's provider, so this page keeps the pointer) | no |

#### `docs/user/source-control.md` (1 hunk, 7 `loom:` lines)
#43206 rewrote the whole guide: intro, host table, and "## Review turn changes" now holds the Commits view, commit links and multi-repository lines as bullets. Loom's 134-line side is the base intro and turn-review prose plus Loom's change-review content. This resolution also fixes issue #604 items 2 and 3.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @3 | 134/1c | #43206 (intro line; the rest of the new file merged) | Turn-list sentence (`<!-- loom: change review -->`), stacked branch base paragraph (`<!-- loom: stacked branch base -->`), and three sections: "Review since your last message", "See which thread wrote each change" (with the code-query block), "Review changes from the Files tree" | D | Take upstream's line. Then, in upstream's "## Review turn changes" (outside the conflict, @167): after its first paragraph and before its bullets, insert Loom's "The Turn list offers only turns that changed a file. <!-- loom: change review -->" and the stacked-branch marker and paragraph. After that section's last bullet, before "## Create, review, and merge pull requests", insert Loom's three `##` sections verbatim, each with its marker, from "## Review since your last message" to "…**Open whole file** on any file opens it the same way." Placing them after upstream's bullets puts the multi-repository, Commits and commit-link lines back under "Review turn changes" (#604 item 2). In "## Linked pull requests and watching", end the "Watching stops automatically…" bullet's "Subagents cannot watch PRs—the parent thread watches instead." with ` <!-- loom: DL-471 --> A Loom workstream thread watches its own pull request.` (#604 item 3; `PullRequestWatchService.ts` carries the matching marked clause). All other Loom-side lines are base text upstream rewrote: drop | reads |

#### `docs/user/thread-sidebar.md` (1 hunk, 1 `loom:` line)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @70 | 38/2c | #43206 two bullets (Command palette, Copy reference); #37700 adds `"exact phrase"` search | Loom's whole "Find and reference work" text for thread-content search (`<!-- loom: thread-content search -->`): palette, sidebar box, mobile, switches | D | Loom's 38 lines replace upstream's **Command palette** bullet; keep upstream's **Copy reference** bullet after them (it replaces a base paragraph upstream deleted outside the conflict). Add upstream's double-quote sentence ("Put words in double quotes to find them together.") after Loom's first paragraph only if zone B.3's `ThreadSearch.ts` resolution keeps #37700 working for Loom's search | no |

#### `docs/user/usage.md` (1 hunk, 3 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @51 | 29/1c | #43206 splits "Connect a CLIProxyAPI hub" and the new "Connect an HTTP quota source" (#41291) | Hub login health, re-login reminder, pooled sources by email (`<!-- loom: hub login health… -->`), then the base "This connection supplies usage information…" paragraph | D | Upstream's line stays under "## Connect an HTTP quota source". Move Loom's three paragraphs with their marker (from the marker to "…back in the hub's pool.") up, under "## Connect a CLIProxyAPI hub" after upstream's paragraph. Drop the base "This connection supplies…" paragraph (upstream's hub paragraph now says it) | no |

#### `evals/README.md` (1 hunk, 2 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @7 | 11/8c | adds the `workflow-authoring` row | `explainer-density` and `loom-handback` rows and their marker | U | Upstream's table header and six rows, then Loom's two rows, then the marker line. `vp fmt` re-pads the columns | no |

#### The three files upstream deleted

| File | Loom's delta (`git diff $B HEAD`) | Where upstream moved the rest | Resolution | Gate 1 |
| --- | --- | --- | --- | --- |
| `docs/internals/glossary.md` | Three sections: Loom side threads (`<!-- loom: side threads -->`), Loom diff authorship (`<!-- loom: diff author query -->`), Loom deploys (unmarked heading, 16 terms) | Upstream's shared terms are now `docs/internals/00_glossary.md` (same tables, compressed) | **Keep as a Loom-owned file at the same path, holding only Loom's terms.** Write it as: `# Loom glossary`, one line "Loom's own terms. T3 Code's shared vocabulary (environment, thread, turn, orchestration, providers and checkpoints) is in [00_glossary.md](./00_glossary.md).", then Loom's three sections verbatim (add `<!-- loom: deploys -->` above "## Loom deploys"). Drop the base sections, which now live in `00_glossary.md`. `git add` it. Kept at this path because three model-read texts name it: Loom's `AGENTS.md`, the in-repo `skills/cold-reader/SKILL.md` (its researcher brief says "Read those first" with this path), and pi-craft's `domain-modeling` skill ("loom's is `docs/internals/glossary.md`"), which lives in another repo; moving the terms into `00_glossary.md` would break all three or need a pi-craft PR | reads |
| `docs/operations/development.md` | `<!-- loom: host git prerequisite (#329) -->` git 2.41 paragraph; `<!-- loom: port-scoped dev home and unguarded seed (DL-1500, DL-1608) -->` state-and-ports paragraph | `docs/operations/00_development.md` (114 lines, same sections) | **Delete** (`git rm`) and re-home both seams into `00_development.md` (see Unmarked files) | no |
| `docs/operations/observability.md` | `<!-- loom: sqlite statement spans are opt-in -->` sentence, the `T3CODE_TRACE_SQL_STATEMENTS` env line, the span-boundaries bullet | `docs/operations/04_observability.md` (59 lines; the span-boundaries list is gone) | **Delete** and re-home the first two into `04_observability.md` (see Unmarked files); the third had a list to live in and that list is gone | no |

### Silently merged files in this zone Gate 2 should read
- `AGENTS.md`: the silent rewrite above; Gate 2 confirms `git diff HEAD -- AGENTS.md` is the five path edits.
- `TRADEMARK.md` (new upstream file, #41898): arrives as is. Not a merge question; see the findings' note for Carl.
- `.coderabbit.config.ts`: #41330's docs enforcement lives here; inert in Loom (no CodeRabbit reviews on `QuinRiva/loom`); take upstream's.

### Unmarked files S1 must edit
- `docs/operations/00_development.md` (new upstream file): under "## First checkout", before "Install [Vite+]", insert Loom's `<!-- loom: host git prerequisite (#329) -->` marker and its git 2.41 paragraph verbatim from `git show HEAD:docs/operations/development.md`. Replace the **State and ports** bullet's text after its label with ` <!-- loom: port-scoped dev home and unguarded seed (DL-1500, DL-1608) -->` and Loom's paragraph as one bullet (per-port home `<base>/dev-instances/<port>`; worktree `.t3` outranks `T3CODE_HOME`; main checkout `T3CODE_HOME` else `~/.t3`; `--home-dir` replaces the base; `dev:desktop` uses the base; seeding through `migrate-dev-db` from a read-only slice with no size limit; `--no-seed` / `T3CODE_DEV_SEED=0`), then keep upstream's last two sentences ("Never point a dev server at `~/.t3/userdata`. Read actual ports from `[dev-runner]` output …"). Upstream's 500 MiB and `~/.t3/dev` claims are false for Loom (pull 16 B.1 row 2). Conditional on `scripts/dev-runner.ts` (auto-merged; its test is zone B.5's) still behaving as DL-1500/DL-1608 describe. Leave upstream's Windows, forge-mirror and desktop-artifact sections as upstream ships them.
- `docs/operations/04_observability.md` (new upstream file): after the paragraph ending "…Metrics live only in-process unless OTLP export is enabled.", insert `<!-- loom: sqlite statement spans are opt-in -->` and "Loom drops per-statement `sqlite` spans, in the local file and in OTLP export, unless `T3CODE_TRACE_SQL_STATEMENTS=true`; they were over half the trace file's bytes. `sql.transaction` spans are kept." In the **Trace tuning** bullet append "`T3CODE_TRACE_SQL_STATEMENTS` (Loom: per-statement `sqlite` spans, default off) <!-- loom: -->". The wrapper (`apps/server/src/observability/sqlStatementSpans.loom.ts`, wired in the auto-merged `Observability.ts` l.85) is intact in the trial tree and runs ahead of upstream's new routine-span sampling (#43209).
- `docs/internals/glossary.md`: as the deleted-files table says.
- Optional, soft: `docs/design/change-review-intent.md:104` cites `docs/internals/overview.md` "Turn completion and checkpoints"; that heading is now in `docs/internals/01_architecture.md`. `packages/provider-core/src/server/IdAllocator.ts:206` (a Loom comment) cites the deleted `docs/orchestration-v2/entity-ids-and-correlation.md`. Neither is read as an instruction.

### Left for the integration tracks (S2)
- `vp fmt` over the resolved Markdown (table padding in `evals/README.md`, `docs/README.md`).
- Feature truth of the re-applied user-doc lines follows the feature zones: the meter's settings path (labs and settings zone), `!` search and thread-content search (zones B.3 and B.9), change review, diff authorship, code query, stacked branch base, hub login health, pooled usage sources, `]`/`[` change navigation. If a feature zone rules a Loom feature superseded, its doc lines go with it.
