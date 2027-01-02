## Appendix B.2: docs, `AGENTS.md` and evals (13 files, 26 hunks, 38 `loom:` lines)

**Owner: S1 lead, closing.** Read with §7 (the rules) and §8 (the rulings). Gate 1 reads **5** of the 26 rows and **3** of the 8 unmarked edits. Written from a read of both sides of every hunk, then applied by script to a copy of the trial; on the result every link and every heading link in `docs/` and `AGENTS.md` resolves, and every line Loom had added is there, moved, or listed below as reworded. "@line" numbers are lines of the mid-merge trial file. The copies and the script (`resolve_docs.py`) are in `.artifacts/pull21-measure/resolved/mobiledocs/` (gitignored, in this worktree); each resolved file can be copied from `tree/` there.

Upstream rewrote its docs this week: the user guide lost about 1,100 lines and sixteen pages (#69380), `AGENTS.md` halved (#69316, #69393, #68900), and the contributor pages were trimmed. Three rules settle almost every row:

1. **`AGENTS.md` and `README.md` are Loom's files, taken whole** (R40, R94, DL-4044). Never resolve `AGENTS.md` by hunk: upstream renamed a heading outside the markers, and it merged silently.
2. **The user guide takes upstream's shorter text, and Loom's own additions go back onto it** (DL-4717). Old upstream sentences that sit on Loom's side of a hunk only because a Loom sentence was on the same line are not Loom's, and go. What stays is what Loom does differently, one marked sentence or section each.
3. **No Loom section lost its page.** None of the sixteen deleted pages carried a Loom line. Two Loom passages do lose their place inside a page, because upstream moved that subject to another section: see edits D3 and D4.

### Paths in this zone
- `AGENTS.md` · 3 hunks · c@3:1/1 c@77:13/17 c@113:126/55, and a heading at l.88
- `README.md` · 4 · c@7:1/8 c@24:5/1 c@38:20/1 c@106:5/13
- `docs/README.md` · 2 · c@3:31/1 c@60:7/1
- `docs/operations/00_development.md` · 1 · c@51:2/1
- `docs/operations/04_observability.md` · 2 · c@20:9/8 c@57:7/4
- `docs/user/composer.md` · 3 · c@26:63/1 c@106:10/3 c@136:5/1
- `docs/user/diagnostics.md` · 1 · c@8:1/1
- `docs/user/providers-claude.md` · 2 · c@22:15/1 c@66:40/4
- `docs/user/source-control.md` · 3 · c@46:13/3 c@170:4/1 c@187:4/2
- `docs/user/subagents.md` · 1 · c@11:12/3
- `docs/user/thread-sidebar.md` · 2 · c@36:22/4 c@75:69/2
- `docs/user/tools.md` · 1 · c@3:6/1
- `evals/README.md` · 1 · c@7:14/10

### Per-hunk doctrine

#### `AGENTS.md`

One step for the whole file: `git show HEAD:AGENTS.md > AGENTS.md`. Compared with the trial, **exactly one line of upstream's merged outside the three hunks**: the heading `## The three ways to hurt yourself` became `## Protect the running app` (l.88). Resolving the three hunks on Loom's side leaves it, above a numbered list that the text elsewhere calls "rule 1". Every path, script and heading Loom's file names still exists in the trial.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @3 | 1/1c | #68900 | the opening paragraph | Loom's file | Loom's | **reads** (one check for the file) |
| 2 @77 | 13/17c | #65229, #69808 | "Fork-specific notes" | Loom's file | Loom's | **reads** |
| 3 @113 | 126/55c | #69316, #69393, #68900, #65199, #69893 | everything from "The three ways" to "Additional tips" | Loom's file | Loom's | **reads** |

**Upstream's new guidance, and whether it is true here and unsaid:**

| Upstream now says | In Loom | Take? |
| --- | --- | --- |
| Bound an ad hoc build or replay loop with `systemd-run --scope` and a memory limit; after exit 137 shrink the job | True, and it matters more here: Loom's service stops as a whole if any process in it is killed for memory, and agents' shells run inside it (`tools/heavy.sh`) | **yes** (DL-4716) |
| `vp run check` without paths checks everything and needs about 12 GB | True. Loom's file says "pass paths while iterating" but not what happens otherwise | **yes** (DL-4716) |
| Read the setup state from `.t3/setup-running`; share with `--home-dir .t3`; seed limits | Not true: Loom has its own setup file, per-port homes and seed | no |
| Ship on both phone apps together; i18n commands; ask Theo before rewording | Upstream's own policy, except the i18n commands, which edit D6 puts where they are needed | no |
| Keep `Co-authored-by` lines in the last paragraph of a commit message | True of GitHub. Loom's commits do not use those lines | no |
| Fix the cause before adding UI; protect the core paths; keep the diff the size of the ask; trust the model | Good advice, and policy. Carl asked for a shorter file (DL-3813) | no |

**The addition, as its own commit after the merge commit** (so that R40's check, no difference from Loom's file, holds on the merge). It adds 399 bytes: 26,397 of the 27,082 that `agentContextLimits.json` allows. The full text is in `.artifacts/pull21-measure/resolved/mobiledocs/AGENTS.proposed.md`. It is model-read text that no one has asked for, so the lead decides; if it is dropped, nothing else changes.

- In "Verifying", "It is not cached, so pass paths while iterating." becomes: `It is not cached, so pass paths while iterating: without paths it checks the whole workspace and needs about 12 GB of memory.`
- In "Dev servers", before "Need a second checkout?":

   ```md
   - Bound an ad hoc build, bundle or replay loop, so that running out of memory ends it and nothing else: `systemd-run --user --scope --quiet --collect --slice-inherit -p MemoryMax=4G -p MemorySwapMax=0 -- timeout -k 10 300 <command>`. A `--scope` still ends with your shell. After exit 137, shrink the job before retrying.
   ```

   The third sentence is Loom's: the bullet above it forbids `systemd-run` for detaching, and this use does not detach.

#### `README.md`

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @7, 2 @24, 3 @38, 4 @106 | 1/8c, 5/1c, 20/1c, 5/13c | #69380, #69393 | Loom's own README | Loom's file (R94) | Loom's side of all four, in one step: `git show HEAD:README.md > README.md`. Nothing of upstream's merged outside them | no |

#### `docs/README.md`

Upstream cut the index to a few lines and points at `user/README.md`.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @3 | 31/1c | #69380 | one line, plan queries | D | Upstream's line, a blank line, `- [Querying a plan or recap](user/plan-queries.md) <!-- loom: query threads -->`. Loom's side links 15 pages that no longer exist | no |
| 2 @60 | 7/1c | #69393 | one line, shipping | D | Upstream's line, a blank line, `- [Shipping (branch → PR → merge)](operations/shipping.md) <!-- loom: -->` | no |

#### `docs/operations/00_development.md`, `04_observability.md`

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 00 1 @51 | 2/1c | #69316 | "State and ports" | U | Upstream's line without its last sentence ("Read actual ports …", which Loom's line already ends with), then Loom's second line. With edit D1 | no |
| 04 1 @20 | 9/8c | #69393 | SQL statement spans are off | D | Upstream's eight lines, a blank line, then Loom's `<!-- loom: sqlite statement spans are opt-in -->`, a blank line and the "Loom drops per-statement …" paragraph. Drop the other three paragraphs: old upstream text | no |
| 04 2 @57 | 7/4c | #69393 | a mention of the same switch | D | Upstream's four lines. The switch is named by hunk 1's paragraph | no |

`04_observability.md` keeps two `loom` marks, the count R85 expects, because edit D2 adds one. `00_development.md` has four.

#### The user guide

Loom's delta is what Loom's product does differently. Each resolution is upstream's lines, then the Loom text named.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| `composer.md` 1 @26 | 63/1c | #69380 | "Pin comments on an image" | D | Upstream's line, a blank line, the section `## Pin comments on an image` with `<!-- loom: image pins -->` under its heading (it had no mark), and its two paragraphs. Drop the rest | no |
| `composer.md` 2 @106 | 10/3c | #69380 | the context meter | D | Upstream's three, then the bullet that starts `- <!-- loom: meter on by default -->` | no |
| `composer.md` 3 @136 | 5/1c | #69380 | `!` searches threads | D | Upstream's line. Loom's sentence goes to "Reference work": edit D3 | **reads** |
| `diagnostics.md` 1 @8 | 1/1c | #65590 | Linux needs a login session | U | Upstream's line with Loom's ending joined to it, from ` On Linux the server needs a login session` to the comment | no |
| `providers-claude.md` 1 @22 | 15/1c | #69380 | the meter offers **Compact context** | D | Upstream's line, a blank line, `<!-- loom: meter on by default --> Web and desktop also offer **Compact context** from the context meter, which is on by default; see [commands and skills](./composer.md#commands-and-skills) to turn it off.` | no |
| `providers-claude.md` 2 @66 | 40/4c | #65479 | "View limits for a pooled Claude router" | U | Upstream's four lines, a blank line, Loom's 40. `usage.md` links to upstream's four | no |
| `source-control.md` 1 @46 | 13/3c | #69380 | turns with changes; the stacked base | D | Upstream's three, a blank line, Loom's lines from "The Turn list offers" to "in use." Drop Loom's last three bullets | no |
| `source-control.md` 2 @170 | 4/1c | #69380 | withheld tools (DL-2418); DL-471 | D (DL-4718) | Upstream's line, a blank line, the first paragraph below | no |
| `source-control.md` 3 @187 | 4/2c | #69380 | withheld tools (DL-2416) | D (DL-4718) | Upstream's two, a blank line, the second paragraph below | no |
| `subagents.md` 1 @11 | 12/3c | #69380 | no `delegate_task`; DL-471 | D | Loom's first line (the `delegate_task` paragraph), a blank line, upstream's three, a blank line, `<!-- loom: DL-471 --> A Loom workstream thread watches its own pull request.` | no |
| `thread-sidebar.md` 1 @36 | 22/4c | #69380 | "Steps left for you"; a finished thread settles | D | Upstream's first three lines, a blank line, `### Steps left for you` with its mark and two paragraphs, a blank line. The settlement sentence is edit D5 | no |
| `thread-sidebar.md` 2 @75 | 69/2c | #69051 | what search reads | D | Upstream's two. Loom's text moves up the page: edit D4 | **reads** |
| `tools.md` 1 @3 | 6/1c | #69380 | no tool to add a server | D (DL-4718) | Upstream's line, a blank line, the third paragraph below | no |

```md
<!-- loom: upstream PR tools withheld (DL-2418) --> Loom's agents do not get T3 Code's pull request tools: they work pull requests with the `gh` command line under your sign-in, and their own tools link, unlink and watch a thread's pull requests. <!-- loom: DL-471 --> A Loom workstream thread watches its own pull request.

<!-- loom: issue tools withheld (DL-2416) --> Loom's agents do not get the issue tools, so they file no issues here and cannot link one: link the issue yourself. On GitHub they can file one with the `gh` command line.

<!-- loom: t3_mcp_server_update withheld --> Loom's agents do not get the tool that adds a server, so on Loom add it in **Settings → Tools**, or for one project by editing the file as [below](#per-project).
```

#### `evals/README.md`

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @7 | 14/10c | #62632 (a `thread-search` eval) | three Loom rows and their mark | U | Loom's 14 lines with upstream's `thread-search` row, padded to Loom's widths, after `mcp-tool-use`. Eleven rows | no |

Open Loom PR #753 edits this file once, in "Run an eval" (the line that starts "`loom-handback` and `explainer-density` run on"). It does not touch this hunk or the sentence upstream changed, so either order merges clean.

### Unmarked files

- **D1 (reads, DL-4719).** `docs/operations/00_development.md`: upstream's new section `### Dev state` merged silently just below the hunk. In Loom it is wrong: dev state lives in a home per port, the main checkout uses `T3CODE_HOME`, and the seed has no 500 MiB limit. It also links to a heading Loom's `AGENTS.md` does not have. Replace the section, heading to last bullet, with: `<!-- loom: upstream's "Dev state" section is left out: its homes and its 500 MiB seed limit are not Loom's. See "State and ports" above, and "Test data" in AGENTS.md for a refresh. -->`
- **D2.** `docs/operations/04_observability.md`, after the table of state directories, a blank line, `<!-- loom: port-scoped dev home -->`, a blank line, and: ``` `vp run dev` in Loom keeps each server's state in a home of its own, `<base>/dev-instances/<port>`, which its `[dev-runner]` line prints. Use `<that home>/userdata` wherever a command below says `$PWD/.t3/userdata`. ```
- **D3 (reads).** `docs/user/composer.md`, in "Reference work", after the bullet about `#`: ``` - <!-- loom: the `!` thread search (DL-750) --> On web and desktop, `!` searches threads only and its query can span several words, so `!review the parser` finds "Review the parser"; Escape closes the list. ```
- **D4 (reads).** `docs/user/thread-sidebar.md`, just before `## Settle, snooze, and archive`: a heading `### What search reads`, then Loom's side of hunk 2 from "Search threads from the command palette" to "picker keeps its choice, as it does for the thread list.", unchanged, with its mark.
- **D5.** `docs/user/thread-sidebar.md`, in "Link a pull request", after "Active work and pending input block automatic settlement.": ` <!-- loom: finished threads, open questions --> A thread whose agent marked its work finished settles once you have opened it after its last reply, unless its PR is still open. A question the agent is not waiting on does not block settlement.`
- **D6 (DL-4720).** `docs/internals/14_i18n.md`, first lines: upstream moved the translation commands into its `AGENTS.md`, which Loom does not take. `Follow [catalog generation](../../AGENTS.md#hit-every-surface). Both mobile clients use` and the start of the next line become: ``` <!-- loom: the commands, which Loom's AGENTS.md does not carry --> Run `vp run i18n:generate` in each affected app (`apps/web`, `apps/desktop`, or `apps/mobile` for both mobile clients), translate the catalogs, and run `vp run i18n:check` at the root. Both mobile clients use `apps/mobile` catalogs. ```
- **D7 (DL-4720).** `docs/internals/glossary.md` l.3 (Loom only) points at `00_glossary.md`, which upstream deleted (#69393). It becomes: `Loom's own terms. T3 Code's shared vocabulary (environment, project, thread, turn, command, event, projection, checkpoint) is in the opening paragraph and "How it works" of [AGENTS.md](../../AGENTS.md).`
- **D8 (DL-4720).** `.agents/skills/test-t3-app/SKILL.md` l.62: `[Working locally](../../../AGENTS.md#working-locally)` becomes `[Dev servers](../../../AGENTS.md#dev-servers) <!-- loom: Loom's heading -->`.

### Left for the integration session

- `agentContextLimit.test.ts` measures `AGENTS.md`: 25,998 bytes after the merge, 26,397 with the addition, limit 27,082.
- The features thread's follow-up on the two test skills (their `--home-dir .t3`) is separate from D8.
- `docs/user/tools.md` still says Pi gets no servers from **Settings → Tools**. It said so before this week too. Whoever changes that in the product changes the line.

### Silently merged files in this zone the overlap review should read

- `docs/user/source-control.md`: Loom's three long sections (review since your message, who wrote each change, the Files tree) merged between upstream's shortened ones and read in order.
- `docs/user/remote-access.md`, `usage.md`, `keybindings.md`, `html-renders.md`, `prompt-links.md`, `providers-pi.md`: no conflict, every Loom line present, every link resolves. Nothing to do.

### Scripted proofs

Run from the root of the resolved tree; under a second. On the scratch resolution all 29 hold. On the unresolved trial 17 fail. With upstream's side taken for every hunk and no unmarked edit 24 fail; with Loom's side everywhere, 15. They judge the merge commit, before the optional addition to `AGENTS.md`, and hold after it too.

```bash
# from the root of the resolved tree; prints one line per check
U=docs/user; O=docs/operations
p() { got=$(eval "$3" | tr '\n' ' ' | sed 's/ $//'); [ "$got" = "$1" ] && echo "ok   $2" || echo "BAD  $2: want $1, got $got"; }
p 0 'no marker left in the zone' "grep -lE '^(<<<<<<<|>>>>>>>) ' AGENTS.md README.md docs/README.md $O/0*.md $U/*.md evals/README.md | wc -l"
p 2 'AGENTS.md: Loom headings, no silent rename'     "grep -cE '^## (The three ways to hurt yourself|Fork-specific notes)$' AGENTS.md"
p 0 'AGENTS.md: none of upstream rules for its own repo' "grep -cE '^## (Protect the running app|Before you propose or ship|Working locally)$|Theo' AGENTS.md"
p yes 'AGENTS.md: size is Loom s, under its limit'   "b=\$(wc -c < AGENTS.md); [ \$b -ge 25000 ] && [ \$b -le 27082 ] && echo yes || echo \$b"
p 1 'README.md: unofficial fork'                     "grep -c 'Loom is an unofficial fork' README.md"
p 0 'README.md: no upstream store links'             "grep -cE 'apps.apple.com|play.google.com|npx t3@latest' README.md"
p 2 'docs/README: plan queries, shipping'            "grep -cE '\((user/plan-queries|operations/shipping)\.md\) <!-- loom' docs/README.md"
p 1 '00_development 1: per-port home'                "grep -c 'keeps its state in a per-port home' $O/00_development.md"
p 0 'D1: no upstream dev-state facts'                "grep -cE '^### Dev state|at most 500 MiB' $O/00_development.md"
p 1 '04_observability 1: statement spans'            "grep -c 'T3CODE_TRACE_SQL_STATEMENTS=true' $O/04_observability.md"
p 1 'D2: per-port state directory'                   "grep -c 'loom: port-scoped dev home' $O/04_observability.md"
p 1 'composer 1: pins on an image'                   "grep -c '^## Pin comments on an image' $U/composer.md"
p 1 'composer 2: context meter'                      "grep -c 'loom: meter on by default' $U/composer.md"
p 1 'D3: the ! thread search'                        "grep -A4 'type .#. and a PR number' $U/composer.md | grep -c 'searches threads only'"
p 1 'composer 1: upstream short page, one edit section' "grep -c '^## Edit an earlier prompt' $U/composer.md"
p 1 'diagnostics 1: background agents and polkit'    "grep 'background agent is running' $U/diagnostics.md | grep -c 'inhibit-block-sleep'"
p 2 'providers-claude 1, 2'                          "grep -cE 'loom: (meter on by default|pooled-subscription)' $U/providers-claude.md"
p 1 'providers-claude 2: hub cache advice kept'      "grep -c 'native-entrypoints' $U/providers-claude.md"
p 4 'source-control 1 to 3'                          "grep -oE 'loom: (stacked branch base|upstream PR tools withheld|DL-471|issue tools withheld)' $U/source-control.md | wc -l"
p 3 'source-control: the three merged Loom sections' "grep -cE '^## (Review since your last message|See which thread wrote each change|Review changes from the Files tree)' $U/source-control.md"
p 2 'subagents 1'                                    "grep -cE 'loom: (delegate_task withheld|DL-471)' $U/subagents.md"
p 1 'thread-sidebar 1: Left for you'                 "grep -c '^### Steps left for you' $U/thread-sidebar.md"
p yes 'thread-sidebar 2, D4: search text under Find and organize' "awk '/^## /{h=\$0} /loom: thread-content search/{print (h==\"## Find and organize work\") ? \"yes\" : \"no\"}' $U/thread-sidebar.md"
p 1 'D5: a finished thread settles'                  "grep -c 'marked its work finished settles once you have opened it' $U/thread-sidebar.md"
p 1 'tools 1: who can add a server'                  "grep -c 't3_mcp_server_update withheld' $U/tools.md"
p 11 'evals: eleven rows'                            "grep -cE '^\| \[[a-z-]+\]\([a-z-]+/\)' evals/README.md"
p 1 'D6: the translation commands'                   "grep -c 'vp run i18n:generate' docs/internals/14_i18n.md"
p 0 'D7: no link to the deleted glossary'            "grep -c '(./00_glossary.md)' docs/internals/glossary.md"
p 0 'D8: no link to a heading Loom lacks'            "cat docs/internals/*.md $O/*.md .agents/skills/test-t3-app/SKILL.md | grep -cE 'AGENTS.md#(protect-the-running-app|working-locally)'"
```
