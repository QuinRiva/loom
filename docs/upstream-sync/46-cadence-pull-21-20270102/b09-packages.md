## Appendix B.9: contracts, shared, client-runtime, terminal (19 files, 29 hunks, 165 `loom:` lines)

Owned by the **S1 packages lane** (with B.10), which resolves this zone first because the other lanes compile against these contracts. `packages/contracts/src/index.ts` is the exception: the **S1 lead** resolves it (DL-4536). The lane also makes the unmarked edits under `packages/`: **9 places in 5 files**. Gate 1 reads **8** rows here and 4 of the edits. Read with §7 (the rules) and §8 (the rulings). Written from a read of both sides of every hunk, then applied by script to a copy of the trial: every resolved file parses, declares every name it uses and imports only names that exist. "@line" numbers are lines of the mid-merge trial file. The resolved copies and the script are in `.artifacts/pull21-measure/resolved/panelspkgs/` (gitignored, in this worktree); diff a lane's result against them.

Eight of the 29 hunks are only the deleted `@t3tools/contracts` barrel (#64051), and most of the rest are two edits side by side. Five things are not mechanical, and each one **compiles when it is got wrong**:

1. **The "Sign in required" notice moved to a function with no marker.** Upstream split the code that opens a connection into a new function, `open` (#63094). Loom's line, which turns a refused sign-in into "Sign in required" instead of endless reconnecting, must go to `connection/driver.ts` @747. No test covers it.
2. **Copied thread links.** Upstream replaced the text scanner in `threadLinks.ts` with a Markdown parser (#68792). Loom's copied links point at Loom's own server, and the parser asks about the hosted address in four places that have no marker. Without them a pasted Loom link stays a bare address.
3. **The phone's new fast start** (#70499) draws from a short copy of each thread row, read without a schema. Loom's open questions hold a time, and that copy leaves it as text: opening a workstream screen just after launch would then throw. One edit in `platform/homeShellRow.ts`, a file new this week.
4. **The same fast start can skip saving a goal edit.** Loom's rule that a goal edit must reach the saved list (DL-3230) needs a second copy, in `environmentShells.ts` @1006.
5. **Pi must stay off the disabled list** in `settings.ts`. Taking upstream's line turns pi off.

`environmentShells.ts` itself is safe this week: all 32 lines of `origin/main` that mention Loom are in the trial, and its two conflicts are imports only. Nothing in this zone writes to the phone's `threadListLayout.ts` (DL-4710), which the phone zone owns.

### Paths in this zone
- `packages/contracts/src/index.ts` · deleted upstream, edited by Loom · 0 hunks · 6 `loom:` lines · **S1 lead**
- `packages/contracts/src/orchestrationV2.ts` · 1 hunk · 27 `loom:` lines · c@4518:5/8
- `packages/contracts/src/project.ts` · 1 hunk · 10 `loom:` lines · c@491:7/2
- `packages/contracts/src/scheduledTask.ts` · 1 hunk · 1 `loom:` line · c@304:2/2
- `packages/contracts/src/settings.ts` · 1 hunk · 11 `loom:` lines · c@2127:2/1
- `packages/shared/src/composerContextReferences.ts` · 4 hunks · 23 `loom:` lines · c@450:4/1 c@519:5/9 c@548:2/1 c@570:2/4
- `packages/shared/src/composerContextReferences.test.ts` · 2 hunks · 5 `loom:` lines · c@6:1/1 c@356:2/62
- `packages/shared/src/keybindings.ts` · 1 hunk · 2 `loom:` lines · o@11:3/0
- `packages/shared/src/serverSettings.test.ts` · 1 hunk · 4 `loom:` lines · c@10:3/1
- `packages/shared/src/threadLinks.ts` · 3 hunks · 7 `loom:` lines · c@38:92/17 c@767:29/5 c@811:12/1
- `packages/shared/src/usageLimits.ts` · 1 hunk · 22 `loom:` lines · c@17:8/6
- `packages/client-runtime/src/connection/driver.ts` · 3 hunks · 5 `loom:` lines · o@5:0/1 c@21:5/5 c@921:24/7
- `packages/client-runtime/src/rpc/client.ts` · 1 hunk · 3 `loom:` lines · c@19:4/3
- `packages/client-runtime/src/sideThread.ts` · 1 hunk · 3 `loom:` lines · c@1:5/2
- `packages/client-runtime/src/state/environmentShells.ts` · 2 hunks · 18 `loom:` lines · c@10:7/2 c@48:10/2
- `packages/client-runtime/src/state/shellReducer.ts` · 1 hunk · 5 `loom:` lines · c@7:3/1
- `packages/client-runtime/src/state/threadSearch.ts` · 1 hunk · 7 `loom:` lines · c@27:5/1
- `packages/client-runtime/src/work-log/presentation.test.ts` · 1 hunk · 2 `loom:` lines · c@3:6/6
- `packages/terminal-ghostty/src/links.ts` · 3 hunks · 4 `loom:` lines · c@33:20/5 c@64:181/11 c@265:393/4

### Where each Loom contract name lives

For every zone's import rows. The subpath is `@t3tools/contracts/` plus the module name; the seven Loom-only modules get theirs from the S1 lead (`b01-config-toolchain.md`).

| Module | Loom names in it |
| --- | --- |
| `orchestrationV2.loom` (Loom only) | every `isLoom…` test, `LoomGoalShell`, `LoomThreadShellFields`, `LoomMessageFields`, `LoomOutcome`, the command and event builders |
| `orchestrationV2` | `LoomOpenQuestionSummary` |
| `rpc.loom` (Loom only) | `LOOM_WS_METHODS`, `LoomWsRpcs` |
| `plan` (Loom only) | `PlanComment`, `PlanCommentAnchor`, `PlanCommentMention` and the other `PlanComment…` names |
| `loomLink.loom`, `composerContext.loom`, `contextUsage.loom` (Loom only) | all of each |
| `settings` | everything in `settings.loom`, which it re-exports |
| `baseSchemas` | `GoalId`, `GoalTaskId`, `NonNegativeNumber` |
| `project` | `ProjectReadAbsoluteFile{Input,Error}`, `ProjectListAbsoluteDirectory{Input,Result,Error}`, `ProjectAbsoluteDirectoryEntry`, `ProjectLocateFiles{Input,Result,Error}` |
| `threadSearch` | the eight-value `OrchestrationThreadSearchSource`, `OrchestrationThreadSearchScope`, `OrchestrationThreadSearchSubThreadMatch` |
| `model` | `PI_DEFAULT_MODEL` |
| `keybindings` | `TAB_JUMP_KEYBINDING_COMMANDS`, `TabJumpKeybindingCommand`, `TabKeybindingCommand` |
| `editor` | `isClientLaunchEditor`, `zedRemoteEditorUrl` |
| `providerInstance` | `ProviderUsageSource`, `ProviderUsageSourceKind` |
| `providerUsageLimits` | `UsageLimitSourceLogin`, `UsageLimitSourceRelogin`, `UsageLimitSourceLogin{Start,Finish}{Input,Result}` |
| `server` | `HandoffDraft…`, `RetroDraft…`, `DocumentQuery…`, `CodeQuery…` (each `Input` and `Result`) |

All of these sit outside the markers and are intact in the trial. Of them upstream changed `model`, `project`, `providerUsageLimits`, `rpc`, `server`, `settings`, `scheduledTask` and `orchestrationV2` this week; no Loom name collides with a new one. The seven settings fields the features thread lists (`captainsEnabled`, `telemetryTier`, `holdPhoneAlertsAtComputer`, `deleteOldToolCalls`, `fileLinkOpenTarget`, `foldBackgroundUpdates`, `hiddenSettingsUnlocked`) are in the trial's `settings.ts` at upstream's defaults, and the three it drops are gone. Nothing to do for either.

### Per-hunk doctrine

#### `packages/contracts/src/index.ts` (deleted upstream, 6 `loom:` lines)

**Not this lane's.** The S1 lead renames Loom's version to `packages/contracts/src/slackBridge.loom.ts`, keeps it as the package's root export for the Slack bridge on the cockpit, and deletes `index.ts`. The reason and the exact text are in `b01-config-toolchain.md` (DL-4535, DL-4536). This lane never recreates the file and never writes an import from `@t3tools/contracts` with no subpath: the root export makes such an import compile.

#### `packages/contracts/src/orchestrationV2.ts` (1 hunk, 27 `loom:` lines)

#67339 (agents can leave a thread open when a pull request merges) added a server-only command at the place where Loom splices its own.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @4518 | 5/8c | #67339 | `...makeLoomInternalCommandMembers(…)` and its comment | U | Loom's five lines, then upstream's eight (`thread.pull-request.merge-settlement`) | no |

#### `packages/contracts/src/project.ts` (1 hunk, 10 `loom:` lines)

#65094 added a way to read a file as exact bytes.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @491 | 7/2c | #65094 | `maxBytes` and its comment | U | Loom's seven lines, then upstream's two (`encoding`). Without `maxBytes` the decoder strips it and a plan over 1 MB opens cut short; the caller passes it in a spread, so nothing fails to compile | **reads** |

#### `packages/contracts/src/scheduledTask.ts` (1 hunk, 1 `loom:` line)

#62957 added `createdFrom`, the thread an agent scheduled the task from. Loom's `promptAuthorThreadId` is who last wrote the prompt. Both stay: a person can rewrite an agent's task.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @304 | 2/2c | #62957 | `promptAuthorThreadId` and its comment | U | Loom's two lines, then upstream's two. The order matters for nothing but the proof | **reads** |

#### `packages/contracts/src/settings.ts` (1 hunk, 11 `loom:` lines)

#64534 added the GitHub Copilot provider, off by default. Loom's other nine lines are outside the marker and intact.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @2127 | 2/1c | #64534 | The list without `pi` (DL-84) | D | Loom's comment line, then `["cursor", "githubCopilot", "fx", "kiro", "muse", "opencode", "antigravity"].map((driver) =>`: upstream's new entry, and no `pi` | **reads** |

#### `packages/shared/src/composerContextReferences.ts` (4 hunks, 23 `loom:` lines)

This file writes what an agent reads for each thing attached to a message. Upstream: #69209 and #65914 put an invisible character after each `$` in quoted text, so a quoted `$name` no longer loads a skill; #66224 made one function callable from the provider handoff; #64136 reworded a tool instruction Loom does not send.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @450 | 4/1c | #66224 `export`, one argument | A second argument, the message's other records, so a pin on an image can name its copy | D | Text A below. Upstream's new caller, `ContextHandoffService.ts`, passes one argument, so Loom's needs a default (DL-4674) | no |
| 2 @519 | 5/9c | #69209 | The branch for a comment on a rendered document | D | Text B below: Loom's branch first, then upstream's whole block under the `else if` | **reads** |
| 3 @548 | 2/1c | #64136 | Loom's linked-machine instruction | keep | Loom's side. Upstream's names `t3_thread_read`, which Loom withholds from pi | **reads** |
| 4 @570 | 2/4c | #65914 | No instruction to read the rest | D | Loom's comment line, then `` lines.push(`starts: ${separateSkillSigils(citation.text.replace(/\s+/g, " ").trim())}`); ``. Upstream's `Read it in full` line stays out | **reads** |

Text A:

```ts
export function formatComposerContextProviderPayload(
  record: KnownComposerContextRecord,
  recordsById: ReadonlyMap<string, ComposerContextRecord | undefined> = new Map(), // loom: a pin names its copy
): string {
```

Text B:

```ts
      if (mdx) {
        if (mdx.quotedText.trim()) lines.push("quoted passage:", indent(mdx.quotedText.trim()));
        lines.push(...planCommentAnchorDetails(mdx.anchor));
      } else if (record.diff.trim()) {
        const diff = record.diff.replace(/\n+$/, "");
        const quoted = separateSkillSigils(diff);
        // Unexplained, agents report the joiner to the user as a defect in the file.
        const note =
          quoted === diff
            ? ""
            : " (T3 Code added the invisible U+2060 after each currency sign; the file does not have it, so do not mention it)";
        lines.push(`${record.fenceLanguage ?? "diff"}${note}:`, indent(quoted));
```

#### `packages/shared/src/composerContextReferences.test.ts` (2 hunks, 5 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @6 | 1/1c | #65914 | `DOCUMENT_COMMENTS_NOTE` import | U | Upstream's line, then Loom's | no |
| 2 @356 | 2/62c | #65914, #69209 | The comment and title of Loom's attached-thread case | T | Upstream's two new cases (its first 61 lines, through the blank line after the second `});`), then Loom's two lines. Drop upstream's last line, the title `projects an attached thread as identity plus a read instruction, never its history`: the body below the marker is Loom's | no |

#### `packages/shared/src/keybindings.ts` (1 hunk, 2 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @11 | 3/0o | #64051 | Two types upstream now imports at the top of the same list, and `TAB_JUMP_KEYBINDING_COMMANDS` | U | One line: `  TAB_JUMP_KEYBINDING_COMMANDS, // loom: thread tabs`. Loom's default shortcuts are outside the marker and intact | no |

#### `packages/shared/src/serverSettings.test.ts` (1 hunk, 4 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @10 | 3/1c | #64051 | `type ModelPreferences` | T | ``  type ModelPreferences, // loom: see `legacy` ``, then `} from "@t3tools/contracts/settings";`. `ServerProvider` is already imported at the top | no |

#### `packages/shared/src/threadLinks.ts` (3 hunks, 7 `loom:` lines)

#68792 and #68757 replaced about 90 lines of patterns, and the two functions in hunks 2 and 3, with a Markdown parser. Loom's delta is one idea: a link that starts with the page's own address, once `setPageThreadLinkOrigin` has registered it, is a thread link too. Upstream's `appOrigins` argument does this only where one address is read (`parseThreadLinkHref`); its parser still knows only the hosted address, so Loom's function stays (DL-4673). Loom's cases in `threadLinks.loom.test.ts` were run on the resolved file with the parser's block reader stubbed: all 16 checks hold, a plain `http://` address with a port among them.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @38 | 92/17c | #68792, #68757 | The old patterns, rebuilt per registered origin | D | Text C below, whole. It is upstream's 17 lines less the three constants built from the hosted address, which move into Loom's builder | **reads** |
| 2 @767 | 29/5c | #68792 | `readDestination`, `readParsedThreadDestination` | U side | Upstream's five lines. Loom's one line in the old function is replaced by the edits below | no |
| 3 @811 | 12/1c | #68792 | The old scan loop | U side | Upstream's line | no |

Text C:

```ts
// loom: plus the web page's own origin once registered (setPageThreadLinkOrigin), whose links open here.
let hostedPrefixes = [HOSTED_PREFIX];
const hostedPrefixOf = (text: string, at = 0) =>
  hostedPrefixes.find((prefix) => text.startsWith(prefix, at));
// GFM autolinks drop these after a URL, so a `?` followed only by them ends a sentence.
const TRAILING_PUNCTUATION = String.raw`[?!.,:;*_~'")]`;
// A redirect target belongs to the surrounding URL. Do not shorten an unrecognized URL
// to a thread ID just because its first characters match one.
const BARE_START = /(?<![A-Za-z0-9%/?#=&@+<\\-])(?<![\]/?#=&\\]\()/y;
const BARE_END = String.raw`(?!(?:\\?${TRAILING_PUNCTUATION}|&[A-Za-z]+;)*(?:[\w%/#+=@$(-]|\\(?!${TRAILING_PUNCTUATION})|&(?![A-Za-z]+;)))`;
// Custom IDs can contain colons and thread IDs can span path segments. Keep sentence punctuation out.
const CUSTOM_SEGMENT = "[A-Za-z0-9_%-]+(?:[.:]+[A-Za-z0-9_%-]+)*";
const CUSTOM_LINK = String.raw`${THREAD_LINK_PROTOCOL}://(?:v1/|v2/${CUSTOM_SEGMENT}/)${CUSTOM_SEGMENT}(?:/${CUSTOM_SEGMENT})*`;
const WHOLE_CUSTOM_LINK = new RegExp(`^${CUSTOM_LINK}$`);
const BARE_CUSTOM_LINK = new RegExp(`${BARE_START.source}${CUSTOM_LINK}${BARE_END}`, "g");
// loom: built from the prefixes, so a registered page origin recompiles them.
const compileHostedPatterns = () => {
  const prefixes = hostedPrefixes.map((prefix) => prefix.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&"));
  const HOSTED_LINK = `(?:${prefixes.join("|")})${HOSTED_SEGMENT}/${HOSTED_SEGMENT}`;
  return {
    HOSTED_AUTOLINK: new RegExp(`^${HOSTED_LINK}${BARE_END}`),
    BARE_LINK: new RegExp(
      `${BARE_START.source}(?:${HOSTED_LINK}|${CUSTOM_LINK})${BARE_END}`,
      "g",
    ),
  };
};
let hostedPatterns = compileHostedPatterns();

/**
 * loom: Loom's web page copies thread links on its own origin, which opens the thread on its own
 * server; registering that exact origin reads them back as thread links. Null forgets it.
 */
export function setPageThreadLinkOrigin(origin: string | null): void {
  const prefix = origin === null ? HOSTED_PREFIX : `${new URL(origin).origin}/threads/`;
  hostedPrefixes = prefix === HOSTED_PREFIX ? [HOSTED_PREFIX] : [HOSTED_PREFIX, prefix];
  hostedPatterns = compileHostedPatterns();
}
```

#### `packages/shared/src/usageLimits.ts` (1 hunk, 22 `loom:` lines)

Loom's login alerts sit outside the marker. Upstream moved its notice texts into this file (#64071) beside them, with no overlap.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @17 | 8/6c | #64051 | The tail of the old list, with two Loom types | U side | Upstream's six lines. Loom's two types go to their own modules by edit 2 below; a miss fails to compile | no |

#### `packages/client-runtime/src/connection/driver.ts` (3 hunks, 5 `loom:` lines)

#63094 lets a direct connection open in one round trip less. It pulled the opening steps out of `connect` into `open`, and gave connections that carry a signed key (phones and linked machines) a second path, `openWithHeadersOrTicket`. Loom's line acts only on the browser's own server with a cookie and no key. That always goes through `open`, so the second path needs nothing.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @5 | 0/1o | #63094 | empty | U side | Upstream's `Deferred` import | no |
| 2 @21 | 5/5c | #63094 | `ConnectionBlockedError` as a value | U | `import {`, `  ConnectionBlockedError, // loom: blocked-on-sign-in reclassification`, then `type ConnectionAttemptError,`, `type ConnectionAttemptStage,`, `type ConnectionTarget,`, `type PreparedConnection,`. Loom's list plus upstream's `ConnectionTarget` | no |
| 3 @921 | 24/7c | #63094 | The old inline opening steps, with Loom's sign-in check in them | D | Upstream's seven lines, **and** edit 3 below in the same commit | **reads** |

#### `packages/client-runtime/src/rpc/client.ts` (1 hunk, 3 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @19 | 4/3c | #64051 | `type LOOM_WS_METHODS` | U | Upstream's three lines, then `import type { LOOM_WS_METHODS } from "@t3tools/contracts/rpc.loom"; // loom: deploy toasts` | no |

#### `packages/client-runtime/src/sideThread.ts` (1 hunk, 3 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @1 | 5/2c | #64051 | `OrchestrationV2ThreadShell` | U | `import type {`, `  OrchestrationV2AppThread,`, `  OrchestrationV2ThreadShell, // loom: workstream exemption below`, `} from "@t3tools/contracts/orchestrationV2";`, then upstream's second line | no |

#### `packages/client-runtime/src/state/environmentShells.ts` (2 hunks, 18 `loom:` lines)

The client's thread list for web and phone. Upstream's week: #70499 (rows drawn from a short copy first), #70306, #65563 (a deleted thread's saved copy goes too), #63604. Loom's five pieces (routing of goal, consult, cache and step items; the two subscription flags; the goal clause when saving; the steps list) are all outside the markers and read correctly against the new code, but for edit 4.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @10 | 7/2c | #64051 | Four `isLoom…` tests; two types upstream imports elsewhere | U | Upstream's first line, then text D, then upstream's second line. `ThreadId` is already imported at the top | no |
| 2 @48 | 10/2c | #70306, #65563 | Loom's store imports | U | Upstream's two lines, then Loom's ten less its first (`runCachePersistence`, which upstream's line now covers) | no |

Text D:

```ts
// loom: items that only Loom's server sends
import {
  isLoomCacheShellStreamItem,
  isLoomConsultShellStreamItem,
  isLoomGoalShellStreamItem,
  isLoomHumanStepsShellStreamItem,
} from "@t3tools/contracts/orchestrationV2.loom";
```

#### `packages/client-runtime/src/state/shellReducer.ts` (1 hunk, 5 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @7 | 3/1c | #64051 | The goal item test, its type, and the function that applies it | U | Upstream's line; then `import {`, `  isLoomGoalShellStreamItem,`, `  type LoomGoalShellStreamItem,`, `} from "@t3tools/contracts/orchestrationV2.loom"; // loom:`; then Loom's third line | no |

#### `packages/client-runtime/src/state/threadSearch.ts` (1 hunk, 7 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @27 | 5/1c | #67617 `threadKey` | Loom's search switches | U | Upstream's line, then Loom's five | no |

#### `packages/client-runtime/src/work-log/presentation.test.ts` (1 hunk, 2 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @3 | 6/6c | #64051, #69781 | `ProviderDriverKind`, used by Loom's refused-compact case | T | Upstream's six lines, with `import { ProviderDriverKind } from "@t3tools/contracts/providerInstance"; // loom: refused compact` before its last (`compactDynamicToolOutput`) | no |

#### `packages/terminal-ghostty/src/links.ts` (3 hunks, 4 `loom:` lines)

#62883 and #62871 replaced the terminal's path rules with a few general patterns. **DL-4553 holds against the hunks:** Loom's whole delta is three `export` keywords and their comments, all inside the markers; the three names are gone; and the file on upstream's side is byte for byte upstream's.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @33 | 20/5c | #62883 | `URL_PATTERN` exported | Superseded (DL-4553) | Upstream's side | no |
| 2 @64 | 181/11c | #62883 | `FILE_PATH_PATTERN` exported | Superseded (DL-4553) | Upstream's side | no |
| 3 @265 | 393/4c | #62883 | `trimClosingDelimiters` exported | Superseded (DL-4553) | Upstream's side. Simplest: `git show :3:packages/terminal-ghostty/src/links.ts` whole. The web-chat zone rewrites `chatPathScan.ts` in the same commit or the web build stops | no |

### Unmarked files

Edits S1 must make outside any marker. Lines are of the trial.

1. **`packages/shared/src/threadLinks.ts`**, four places (**reads**; each alone compiles and loses one kind of link):
   - @659 `if (source.startsWith(HOSTED_PREFIX, token.start.offset)) {` becomes `if (hostedPrefixOf(source, token.start.offset) !== undefined) { // loom: page origin`
   - @690 `if (source.startsWith(HOSTED_PREFIX, start)) {` becomes `if (hostedPrefixOf(source, start) !== undefined) { // loom: page origin`
   - @755 `HOSTED_AUTOLINK.exec(candidate)` becomes `hostedPatterns.HOSTED_AUTOLINK.exec(candidate)`, with `// loom: page origin`
   - @759 `text.matchAll(BARE_LINK)` becomes `text.matchAll(hostedPatterns.BARE_LINK)`, with `// loom: page origin`
2. **`packages/shared/src/usageLimits.ts`** @10: after `  UsageLimitSourceAccount,` add `  UsageLimitSourceLogin, // loom: hub login health`. After the import's last line, @13, add `import type { UsageLimitSourceId } from "@t3tools/contracts/usageLimitSourceId"; // loom: login alerts`.
3. **`packages/client-runtime/src/connection/driver.ts`** @747, in `open` (**reads**, DL-4670). Replace `      yield* opened.ready;` with:

   ```ts
         // loom: a rejected cookie-auth upgrade is blocked-on-sign-in, not transient.
         yield* opened.ready.pipe(
           Effect.catch((error) => reclassifyEstablishmentFailure(prepared, error)),
         );
   ```

4. **`packages/client-runtime/src/state/environmentShells.ts`** @1006, in `fillPartialRows` (**reads**, DL-4671). Add `&&` to the line and a second line after it:

   ```ts
           shown.projects === Option.getOrUndefined(cachedSnapshot)?.projects &&
           shown.goals === Option.getOrUndefined(cachedSnapshot)?.goals // loom: a goal edit must reach the cache
   ```

5. **`packages/client-runtime/src/platform/homeShellRow.ts`** @165, new this week (**reads**, DL-4672). Before `    if (thread.latestVisibleMessage) {`:

   ```ts
       // loom: open questions carry a time too
       if (thread.openQuestions) {
         thread.openQuestions = thread.openQuestions.map((open) => withTime(open, "createdAt")!);
       }
   ```

   Do not add `openQuestions` to that file's `THREAD_FIELDS`: it is optional, and the list takes only required fields. Loom's other row fields hold times as text, so they need nothing.

### Left for the integration session

- `packages/shared/src/threadLinks.loom.test.ts` must pass unchanged but for its barrel import. It could not run whole here: `@lezer/markdown` is new and not installed on this machine.
- Nothing tests Loom's "Sign in required" check. The live journey is the proof: sign out in another tab, then restart the server.
- `homeShellRow.ts` deserves one case: a row with an open question comes back with a time. Upstream's own test is `apps/mobile/src/connection/environment-cache-store.test.ts`.
- `packages/client-runtime/stories/ShellHumanSteps.loom.story.ts` runs against the rewritten `testkit`.

### Silently merged files in this zone the overlap review should read

- `packages/client-runtime/src/work-log/presentation.ts` and `threadFeed.ts`: upstream now chooses which running call a live row names (`latestRunningWork`, #63300), passing over a file read that only looks as if it runs. Loom's held call ("Waiting for an earlier call") is the same case and is not passed over, as today. Nothing is lost; letting it give way too is a follow-up.
- `packages/client-runtime/src/state/orchestrationV2Projection.ts` @23: Loom's line imports the barrel in an upstream file. The codemod rewrites it; the grep for a leftover barrel import is the check.
- `packages/contracts/src/server.ts` and `rpc.ts`: 12 lines each that mention Loom, intact, beside a large upstream week.
- Read and found sound: `connection/presentation.ts`, `providerClients.ts`, `archivedThreads.ts`, `assets.ts`, `models.ts`, `projectCommands.ts`, `threadRequests.ts`, `workspaceBasenameLookup.ts`, the two `testkit` files, `contracts/model.ts`, `clientRpcPermissions.ts`, `providerUsageLimits.ts`, `orchestrationV2ShellWire.ts`, `shared/String.ts`, `model.ts`, `paletteSearch.ts`, `serverSettings.ts`, `shell.ts`, `toolOutput.ts`.

### Scripted proofs

Run from the root of the resolved tree; about a second. On the scratch resolution all 33 hold. On the unresolved trial 19 fail. With every hunk on upstream's side and no unmarked edit, the plausible wrong answer, 21 fail; those that still hold guard Loom lines that are outside every marker, or the opposite mistake.

```bash
CR=packages/client-runtime/src; C=packages/contracts/src; S=packages/shared/src; L=packages/terminal-ghostty/src/links.ts
p() { got=$(eval "$3" 2>/dev/null | tr '\n' ' ' | sed 's/ $//'); [ "$got" = "$1" ] && echo "ok   $2" || echo "BAD  $2: want $1, got ${got:-nothing}"; }
p 0 'no marker left in the 18 files' "grep -lE '^(<<<<<<<|>>>>>>>) ' $C/{orchestrationV2,project,scheduledTask,settings}.ts $S/{composerContextReferences,composerContextReferences.test,keybindings,serverSettings.test,threadLinks,usageLimits}.ts $CR/{connection/driver,rpc/client,sideThread,state/environmentShells,state/shellReducer,state/threadSearch,work-log/presentation.test}.ts $L | wc -l"
# contracts
p 1 'index.ts: gone, and the bridge keeps its root export' "[ ! -e $C/index.ts ] && grep -c 'orchestrationV2.loom.ts' $C/slackBridge.loom.ts"
p 2 'orchestrationV2 1: Loom commands and upstream settlement' "grep -cE '^  ...makeLoomInternalCommandMembers\\(|type: Schema.Literal\\(\"thread.pull-request.merge-settlement\"\\)' $C/orchestrationV2.ts"
p 2 'project 1: both read options' "grep -A12 'allowMissing: Schema.optional' $C/project.ts | grep -cE '^  (maxBytes: Schema.optional\\(PositiveInt\\)|encoding: Schema.optional\\(Schema.Literal\\(\"base64\"\\)\\)),'"
p 1 'scheduledTask 1: prompt author beside upstream creator' "grep -A2 '^  promptAuthorThreadId: Schema.optional(ThreadId), // loom' $C/scheduledTask.ts | grep -c 'createdFrom: Schema.optional(OrchestrationV2ThreadReference),'"
p 1 'settings 1: Copilot off by default, pi not listed' "grep -A3 'const DEFAULT_DISABLED_PROVIDER_DRIVERS' $C/settings.ts | grep -c '\"githubCopilot\", \"fx\", \"kiro\", \"muse\", \"opencode\"'"
p 1 'contracts: names other zones import' "grep -lE 'class ProjectLocateFilesError' $C/project.ts | wc -l"
p 1 'contracts: Loom search sources' "grep -A9 'const OrchestrationThreadSearchSource' $C/threadSearch.ts | grep -c '\"report\"'"
# shared
p 1 'composer references 2: a document comment keeps its passage' "grep -c 'if (mdx.quotedText.trim()) lines.push(\"quoted passage:\"' $S/composerContextReferences.ts"
p 1 'composer references 2: quoted lines load no skill' "grep -c 'const quoted = separateSkillSigils(diff);' $S/composerContextReferences.ts"
p 1 'composer references 3: Loom linked tools' "grep -c 'This thread is on a linked machine. To ask or message it' $S/composerContextReferences.ts"
p 0 'composer references 3, 4: no withheld tool named' "grep -vE '^ *//' $S/composerContextReferences.ts | grep -c 't3_thread_read('"
p 1 'composer references 4: the reply opening loads no skill' "grep -c 'lines.push(.starts: .{separateSkillSigils(citation.text' $S/composerContextReferences.ts"
p 1 'composer references 1: the handoff can call it with one argument' "grep -c 'recordsById: ReadonlyMap<string, ComposerContextRecord | undefined> = new Map()' $S/composerContextReferences.ts"
p 1 'keybindings 1: tab jump import' "grep -c '^  TAB_JUMP_KEYBINDING_COMMANDS,' $S/keybindings.ts"
p 2 'threadLinks 1: origin recompiles the patterns' "grep -cE '^let hostedPatterns = compileHostedPatterns|^  hostedPatterns = compileHostedPatterns' $S/threadLinks.ts"
p 2 'threadLinks edits: the reader asks for either prefix' "grep -c 'if (hostedPrefixOf(source, ' $S/threadLinks.ts"
p 2 'threadLinks edits: bare links on either prefix' "grep -cE 'hostedPatterns.(HOSTED_AUTOLINK.exec|BARE_LINK\\))' $S/threadLinks.ts"
p 0 'threadLinks 2, 3: the old scanner is gone' "grep -cE 'THREAD_LINK_OUTSIDE_CODE|readDestination|parsedLinkSource' $S/threadLinks.ts"
p 1 'usageLimits 1: login type from its module' "grep -c '^  UsageLimitSourceLogin, // loom' $S/usageLimits.ts"
p 9 'usageLimits: the nine names stay exported' "grep -cE '^export (interface LoginAlert |function (hubAccountLogin|loginAlerts|loginAttention|loginAttentionText|reloginDueDay|reloginText|unlinkedUsageSources|usageSourceAccounts)[(<])' $S/usageLimits.ts"
# client-runtime
p 1 'driver 3: expired cookie asks for sign-in, at its new home' "grep -A45 '^  const open = Effect.fnUntraced' $CR/connection/driver.ts | grep -c 'reclassifyEstablishmentFailure(prepared, error)'"
p 2 'driver 2: both type and value imports' "grep -cE '^  (ConnectionBlockedError, // loom|type ConnectionTarget,)' $CR/connection/driver.ts"
p 1 'shells 1: Loom items from their module' "grep -A8 'items that only Loom' $CR/state/environmentShells.ts | grep -c 'from \"@t3tools/contracts/orchestrationV2.loom\"'"
p 4 'shells: every Loom item is routed' "grep -cE 'if \\(isLoom(Consult|Cache|HumanSteps|Goal)ShellStreamItem\\(item\\)\\)' $CR/state/environmentShells.ts"
p 2 'shells: the server is asked for goals and steps' "grep -cE '^ +(loom|humanSteps): true as const,' $CR/state/environmentShells.ts"
p 2 'shells edit: a goal edit reaches the cache on both paths' "grep -cE 'snapshot.goals === lastPersisted.snapshot.goals|shown.goals === Option.getOrUndefined\\(cachedSnapshot\\)' $CR/state/environmentShells.ts"
p 1 'home rows edit: an open question keeps its time' "grep -c 'thread.openQuestions = thread.openQuestions.map((open) => withTime(open, \"createdAt\")!);' $CR/platform/homeShellRow.ts"
p 1 'shellReducer 1: goal items apply' "grep -c 'if (isLoomGoalShellStreamItem(event)) return applyLoomGoalItem' $CR/state/shellReducer.ts"
p 2 'threadSearch 1: both imports' "grep -cE 'import . threadKey . from \"./entities.ts\"|from \"./loom/threadSearch.ts\"; // loom' $CR/state/threadSearch.ts"
p 1 'sideThread 1: a workstream child opens in the main view' "grep -c 'if (thread.workstream != null) return null;' $CR/sideThread.ts"
p 0 'nothing here imports the barrel' "grep -hE 'from \"@t3tools/contracts\"' $S/{threadLinks,usageLimits,keybindings,serverSettings.test,composerContextReferences}.ts $CR/{rpc/client,sideThread,state/environmentShells,state/shellReducer,work-log/presentation.test}.ts | wc -l"
# terminal
p '0 0' 'links 1, 2, 3: upstream whole' "grep -ci loom $L; grep -cE 'FILE_PATH_PATTERN|trimClosingDelimiters' $L"
```
