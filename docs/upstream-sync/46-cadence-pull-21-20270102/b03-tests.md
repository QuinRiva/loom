## Appendix B.3, tests: the server core's tests, stories and test kit (12 files, 17 hunks)

Read with rule T (section 7: tests, sparing) and [`b03-server-core.md`](b03-server-core.md), which holds the source half of this zone. "@line" and "l." numbers are lines of the mid-merge trial file and move as hunks resolve.

**Owner: the S1 server lane (with B.4 and B.5; the core lane owns only B.3's source). 12 paths, 17 hunks, no unmarked edit. Gate 1 reads 2 rows**, the two hunks of `runtimeLayer.test.ts`, which are one Loom case cut in half. In every other row a wrong resolution fails the type check or the test itself.

Most rows are upstream's side plus one Loom line that an upstream test needs to build against Loom's services. Nine hunks are the contracts package losing its single entry point (#64051). No row adds `Layer.mock`, `vi.mock` or a Proxy, so upstream's mock ban is not touched: the stand-ins kept here are plain `Layer.succeed` with one real member.

As in B.5, every resolution below was applied to a scratch copy by script. The copies parse, and each import they take from the contracts package exists in the module named. Nothing was type-checked or run.

### Loom's test cases in these files

| File | Loom's part | Kept? | What still checks the behaviour |
| --- | --- | --- | --- |
| `runtimeLayer.test.ts` | the case "refuses to move a workstream root but moves a thread without sub-threads" | **kept** (DL-4623) | It is the only test of the refusal (DL-3252). Upstream's two new cases beside it do not reach it: their sub-threads have no workstream record |
| `runtimeLayer.test.ts` | one project folder per case in two usage-limit tests (outside the markers) | kept | not a behaviour: Loom allows one active project per folder (migration 1018) |
| `ThreadSearch.test.ts` | three upstream query-plan cases left out | **still left out** (DL-4622) | They read an index Loom drops (1065) and two functions Loom does not export. Loom's own search index has its tests |
| `ProjectionControlReads.test.ts` | the corrupt row is a plan, not a message (outside the marker) | kept | the case itself: Loom skips a corrupt message, so upstream's version would not fail as it expects |
| `ShellChangeLog.test.ts` | a tool update carries its times (outside the marker) | kept | the case itself: Loom's card reads them |
| `DelegatedTasks.story.ts`, `ThreadFork.story.ts` | three patterns in Loom's wording | kept, one re-pointed | the stories themselves |
| the other six | stand-ins, error types, an import | kept | not behaviours: the files do not build without them |

No Loom case is dropped.

### Per-hunk doctrine

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| `benchmarks/WireTransferBenchmarkLayers.integration.ts` 1 @30 | 6/4c | #64051 | `UsageLimitSourceError` | E | Upstream's four lines, then `import { UsageLimitSourceError } from "@t3tools/contracts/providerUsageLimits"; // loom: the hub login dialog` | no |
| `CheckpointCaptureService.test.ts` 1 @746 | 2/1c | #50132 | `layerNoLoomWorkstream` beside the old store | U | Upstream's `layerFailingStore,`, then Loom's second line, `            layerNoLoomWorkstream, // loom:`. Loom's first line is base text: upstream wrapped that store | no |
| `EffectWorker.test.ts` 1 @7 | 2/2c | #64051, #62775 | `EnvironmentId` | U | `  EnvironmentId, // loom:`, then upstream's two lines. Loom's `ProviderInstanceId` goes: upstream imports it below | no |
| `EffectWorker.test.ts` 2 @42 | 1/1c | #67294 | `ServerEnvironment` import | U | Upstream's line, then Loom's | no |
| `EffectWorker.test.ts` 3 @112 | 6/2c | #67294 | this server's id, for thread mentions | U | Loom's six lines, then upstream's two | no |
| `ProjectionControlReads.test.ts` 1 @38 | 7/2c | #67294, #62970 | `ServerEnvironment` import and its stand-in | U | Loom's second line (the import), upstream's two lines, then Loom's last five (blank line, comment, `layerEnvironmentIdentity`). Loom's first line goes: `makePersistenceLayers` moved to `testkit/PersistenceLayers.ts` | no |
| `ShellChangeLog.test.ts` 1 @2 | 2/2c | #64051, #65269 | `DateTime` | E | Upstream's two lines, then Loom's second, `import * as DateTime from "effect/DateTime"; // loom:` | no |
| `ThreadSearch.test.ts` 1 @199 | 1/119c | #67294, #63496 | the note saying why three cases are left out | T (DL-3572, DL-4622) | Loom's one line. Upstream's 119 lines are those three cases, changed | no (upstream's side does not build) |
| `runtimeLayer.test.ts` 1 @6714 | 10/11c | #67294 | first half of the Loom case | U (DL-4623) | Upstream's side | **reads** |
| `runtimeLayer.test.ts` 2 @6742 | 15/197c | #67294, #70440 | second half | U (DL-4623) | Upstream's side. **Then put the Loom case back whole**, straight before `it.effect.each(["completed", "interrupted"] as const)("repairs after %s capture"` (trial l.6960), with the command below. The two cases share four lines, which is why git cut it in two: do not join halves by hand | **reads** |
| `ws.test.ts` 1 @82 | 4/7c | #64051 | `UsageLimitSourceError` | E | Upstream's seven lines, then `import { UsageLimitSourceError } from "@t3tools/contracts/providerUsageLimits"; // loom: the hub login dialog`. `UsageLimitSourceSnapshot` is already imported at l.67 | no |
| `stories/DelegatedTasks.story.ts` 1 @74 | 2/6c | #66800 | the pattern for a Loom task id | U | Upstream's first five lines (`failingSteers` and a blank line), then Loom's two. Upstream's `taskReference` goes | no (the story fails) |
| `stories/ThreadFork.story.ts` 1 @76 | 2/1c | #60660 | the pattern in Loom's wording | D (DL-4621) | `          // loom: as above; upstream now points a side chat at itself` and `          /Thread: thread:portable-side\.[\s\S]*PARENT_DISCOVERY_42[\s\S]*side question/,`. Loom's own line names `portable-parent`, which the text no longer does | no (the story fails) |
| `testkit/OrchestratorScenario.ts` 1 @15 | 5/1c | #64051 | `isLoomCommand`, `loomCommandThreadId` | E | Upstream's line, then `import { isLoomCommand, loomCommandThreadId } from "@t3tools/contracts/orchestrationV2.loom"; // loom:` | no |
| `testkit/ProviderReplayHarness.ts` 1 @17 | 3/2c | #64050 | one more error type | E | Upstream's two lines, then Loom's third (`ServerEnvironmentIdPersistenceError`) | no |
| `testkit/ProviderReplayHarness.ts` 2 @247 | 2/1c | #64050 | in the union | E | `  \| SqlError.SqlError`, then Loom's second line | no |
| `testkit/ProviderReplayHarness.ts` 3 @284 | 5/1c | #64050 | in the union | E | Loom's five lines with upstream's names: `  \| Error`, `  \| Migrator.MigrationError`, `  \| PlatformError.PlatformError`, `  \| SqlError.SqlError`, then Loom's last line | no |

`\|` in a cell is a plain `|` in the file.

The Loom case for `runtimeLayer.test.ts`, run once both hunks are at upstream's side:

```sh
python3 - <<'PY'
import subprocess
p='apps/server/src/orchestration-v2/runtimeLayer.test.ts'
end='  it.effect.each(["completed", "interrupted"] as const)("repairs after %s capture"'
loom=subprocess.check_output(['git','show','origin/main:'+p],text=True)
case=loom[loom.index('  // loom: moving only the root would leave'):loom.index(end)]
s=open(p).read(); assert s.count(end)==1 and case not in s
open(p,'w').write(s.replace(end,case+end)); print(case.count('\n'),'lines')
PY
```

It prints `32 lines`.

### Unmarked files

None. One edit that a row here depends on belongs to the source half of the zone: see the side chat item in the next section.

### Left for the integration session

- **A Loom side chat no longer says where to find what was left out (DL-4621).** Upstream #60660 deleted the field through which a side chat's hand-off named its parent. Loom's sentence, "Recover an omitted item only when the request needs it, by asking thread … with mcp__t3-code__consult_thread", is printed only when that field is set (`packages/provider-core/src/server/handoffBudget.ts` l.488). Nothing conflicts and nothing fails. The edit is in the source half's files and is in this thread's findings (`servplat.md`, section 5). The story row above passes with or without it.
- **New upstream cases that may meet a Loom rule when run**, by reading: none needs an edit now. `ws.test.ts` got no new case that opens the sidebar stream without Loom's services. `runtimeLayer.test.ts` has four new cases that use the worktree root as a project folder; each seeds one project in a database of its own.
- **Other stories and replays** may compare a derived id in upstream's form (`node:delegated-task:…`) where Loom's is a digest. Last week three did (DL-4213). Run `stories` and `replays` and re-point the same way.
- **Loom's guard test for the session composer, `runtimeLayer.loom.test.ts`, is not conflicted** and its relative imports all resolve against the trial, name by name. It needs two rewrites: the contracts import (the codemod) and `import { FetchHttpClient } from "effect/http"`, which the new lint rule rejects. Upstream added one service inside the production layer (`AgentPullRequestEnds`) and the layer provides it itself, so the test should not need a new stand-in. Run it first: it is the only test that Loom's role and skills text reaches a session.

### Silently merged files in this zone the overlap review should read

Only what these tests showed; the source half has its own list. `apps/server/src/orchestration-v2/ContextHandoffService.ts` with `packages/provider-core/src/server/handoffBudget.ts`: the side chat item above.

### Scripted proofs

`tools/proofs.sh` runs this block from the root of the tree to judge; it also runs by itself. It prints one line a check, `ok` or `BAD`. Of the five checks, **on the scratch resolution 5 are `ok` and 0 `BAD`; on the unresolved trial 4 are `ok` and 1 `BAD`**. With upstream's side everywhere, 2 are `ok` and 3 `BAD`.

```bash
O=apps/server/src/orchestration-v2
p() { w=$1; l=$2; shift 2; [ "$*" = "$w" ] && echo "ok   $l" || echo "BAD  $l: want $w, got $*"; }
p 0 '0 every hunk: no conflict marker in these 12 files' $(grep -l '^<<<<<<< ' apps/server/benchmarks/WireTransferBenchmarkLayers.integration.ts $O/CheckpointCaptureService.test.ts $O/EffectWorker.test.ts $O/ProjectionControlReads.test.ts $O/ShellChangeLog.test.ts $O/ThreadSearch.test.ts $O/runtimeLayer.test.ts apps/server/src/ws.test.ts apps/server/stories/DelegatedTasks.story.ts apps/server/stories/ThreadFork.story.ts apps/server/testkit/OrchestratorScenario.ts apps/server/testkit/ProviderReplayHarness.ts | grep -c .)
p 1 "1 runtimeLayer.test.ts 1, 2: the Loom case is there" $(grep -c 'refuses to move a workstream root' $O/runtimeLayer.test.ts)
p 2 "2 runtimeLayer.test.ts 1, 2: beside both of upstream's" $(grep -c 'moves a captain without the threads it runs\|moves subagents with their parent, or refuses' $O/runtimeLayer.test.ts)
p 3 "3 runtimeLayer.test.ts 1, 2: the Loom case is whole" $(sed -n '/refuses to move a workstream root/,/^  );/p' $O/runtimeLayer.test.ts | grep -c 'spawnChild\|assert.match(error.message, /sub-threads/)\|assert.equal(moved.projectId, newProjectId)')
p 6 "4 ThreadSearch.test.ts 1: the left-out cases stay out (R134)" $(grep -c 'loom' $O/ThreadSearch.test.ts)
```

| What it proves | Correct | Dropped | Trial |
| --- | --- | --- | --- |
| no conflict marker left in these files | `0` | `0` | `12` |
| the Loom case is there | `1` | `0` | `1` |
| beside both of upstream's | `2` | `2` | `2` |
| and whole | `3` | `0` | `3` |
| the left-out cases stay out (Appendix E, R134) | `6` | `5` | `6` |

"Dropped" is every hunk at upstream's side. All three columns were run on 2 Jan. Where trial equals correct, only the first check shows that the hunk is open.
