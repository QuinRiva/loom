import { assert, it } from "@effect/vitest";
import {
  EnvironmentId,
  EventId,
  MessageId,
  ProjectId,
  ProviderInstanceId,
  RunId,
  ScheduledTaskId,
  ThreadId,
  type OrchestrationV2DomainEvent,
  IssueTrackerKind,
  type ThreadIssueLink,
  type ThreadLinkedPullRequest,
} from "@t3tools/contracts";
import * as NodeServices from "@effect/platform-node/NodeServices";
import * as DateTime from "effect/DateTime";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Fiber from "effect/Fiber";
import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import * as SqlClient from "effect/sql/SqlClient";

import * as SqlitePersistence from "../persistence/Sqlite.ts";
import * as ProjectionStore from "./ProjectionStore.ts";
import * as ProjectStore from "./ProjectStore.ts";
import * as ThreadSearch from "./ThreadSearch.ts";

const layerTest = Layer.mergeAll(
  ThreadSearch.layer,
  ProjectionStore.layer.pipe(Layer.provide(NodeCrypto.layerDigest)),
  ProjectStore.layer,
).pipe(Layer.provideMerge(SqlitePersistence.layerMemory));

const providerInstanceId = ProviderInstanceId.make("codex");
const at = (minute: number) => DateTime.makeUnsafe(Date.UTC(2026, 8, 27, 0, minute));

const createProject = (projectId: ProjectId) =>
  Effect.flatMap(ProjectStore.ProjectStoreV2, (projects) =>
    projects.apply({
      sequence: 0,
      eventId: EventId.make(`created:${projectId}`),
      aggregateKind: "project",
      aggregateId: projectId,
      occurredAt: DateTime.formatIso(at(0)),
      commandId: null,
      causationEventId: null,
      correlationId: null,
      metadata: {},
      type: "project.created",
      payload: {
        projectId,
        title: projectId,
        workspaceRoot: `/work/${projectId}`,
        defaultModelSelection: null,
        scripts: [],
        createdAt: DateTime.formatIso(at(0)),
        updatedAt: DateTime.formatIso(at(0)),
      },
    }),
  );

const thread = (
  threadId: ThreadId,
  projectId: ProjectId,
  overrides: {
    readonly archivedAt?: DateTime.Utc;
    readonly deletedAt?: DateTime.Utc;
    readonly subagentOf?: ThreadId;
    readonly sideChatOf?: ThreadId;
    readonly workflowStep?: boolean;
    readonly delegatedFrom?: {
      readonly environmentId: EnvironmentId;
      readonly threadId: ThreadId;
      readonly title: string;
    };
    readonly departed?: boolean;
    readonly createdBy?: "user" | "agent" | "system";
    readonly title?: string;
    readonly settledAt?: DateTime.Utc;
    readonly linkedPullRequest?: ThreadLinkedPullRequest;
    readonly branchPullRequest?: ThreadLinkedPullRequest;
    readonly issues?: ReadonlyArray<ThreadIssueLink>;
  } = {},
): OrchestrationV2DomainEvent => ({
  id: EventId.make(`created:${threadId}`),
  type: "thread.created",
  threadId,
  providerInstanceId,
  occurredAt: at(0),
  payload: {
    createdBy: overrides.createdBy ?? "user",
    creationSource: overrides.createdBy === "agent" ? "mcp" : "web",
    id: threadId,
    projectId,
    title: overrides.title ?? threadId,
    providerInstanceId,
    modelSelection: { instanceId: providerInstanceId, model: "gpt-5" },
    runtimeMode: "full-access",
    interactionMode: "default",
    branch: null,
    worktreePath: null,
    linkedPullRequest: overrides.linkedPullRequest ?? null,
    branchPullRequest: overrides.branchPullRequest ?? null,
    ...(overrides.issues === undefined ? {} : { issues: overrides.issues }),
    activeProviderThreadId: null,
    ...(overrides.delegatedFrom === undefined ? {} : { delegatedFrom: overrides.delegatedFrom }),
    ...(overrides.departed === true
      ? {
          handoff: {
            handoffId: "handoff-1",
            state: "departed" as const,
            environmentId: EnvironmentId.make("env-target"),
            label: "Target",
            threadId: ThreadId.make(`moved:${threadId}`),
          },
        }
      : {}),
    lineage: overrides.subagentOf
      ? {
          parentThreadId: overrides.subagentOf,
          relationshipToParent: "subagent",
          rootThreadId: overrides.subagentOf,
        }
      : overrides.sideChatOf
        ? {
            parentThreadId: overrides.sideChatOf,
            relationshipToParent: "fork",
            rootThreadId: overrides.sideChatOf,
            sideChat: true,
          }
        : {
            parentThreadId: null,
            relationshipToParent: null,
            rootThreadId: threadId,
            ...(overrides.workflowStep === true ? { workflowStep: true } : {}),
          },
    forkedFrom: null,
    createdAt: at(0),
    updatedAt: at(0),
    archivedAt: overrides.archivedAt ?? null,
    settledOverride: overrides.settledAt === undefined ? null : "settled",
    settledAt: overrides.settledAt ?? null,
    lastVisitedAt: null,
    deletedAt: overrides.deletedAt ?? null,
  },
});

const message = (
  threadId: ThreadId,
  id: string,
  role: "user" | "assistant" | "system",
  text: string,
  options: {
    readonly minute?: number;
    readonly streaming?: boolean;
    readonly createdBy?: "user" | "agent";
    readonly runId?: RunId;
    readonly scheduledTaskId?: string;
  } = {},
): OrchestrationV2DomainEvent => ({
  id: EventId.make(`message:${id}`),
  type: "message.updated",
  threadId,
  providerInstanceId,
  occurredAt: at(options.minute ?? 1),
  payload: {
    createdBy: options.createdBy ?? (role === "user" ? "user" : "agent"),
    creationSource: role === "user" ? "web" : "provider",
    ...(options.scheduledTaskId === undefined
      ? {}
      : { scheduledTaskId: ScheduledTaskId.make(options.scheduledTaskId) }),
    id: MessageId.make(id),
    threadId,
    runId: options.runId ?? null,
    nodeId: null,
    role,
    text,
    attachments: [],
    streaming: options.streaming ?? false,
    createdAt: at(options.minute ?? 1),
    updatedAt: at(options.minute ?? 1),
  },
});

// loom: the legacy-placeholder index test dropped with 069's index (1065), which Loom never reads.

it.layer(layerTest)("ThreadSearch", (it) => {
  // loom: the index query-plan tests (069's index and upstream's project index) dropped with 069's index (1065), which Loom never reads.
  it.effect("returns one finished user or assistant match per active thread", () =>
    Effect.gen(function* () {
      const projections = yield* ProjectionStore.ProjectionStoreV2;
      const search = yield* ThreadSearch.ThreadSearch;
      const project = ProjectId.make("project:search");
      const deletedProject = ProjectId.make("project:search-deleted");
      yield* createProject(project);
      yield* createProject(deletedProject);
      yield* Effect.flatMap(ProjectStore.ProjectStoreV2, (projects) =>
        projects.apply({
          sequence: 0,
          eventId: EventId.make("deleted:project"),
          aggregateKind: "project",
          aggregateId: deletedProject,
          occurredAt: DateTime.formatIso(at(2)),
          commandId: null,
          causationEventId: null,
          correlationId: null,
          metadata: {},
          type: "project.deleted",
          payload: { projectId: deletedProject, deletedAt: DateTime.formatIso(at(2)) },
        }),
      );

      const both = ThreadId.make("thread:both");
      const assistantOnly = ThreadId.make("thread:assistant");
      const events: ReadonlyArray<OrchestrationV2DomainEvent> = [
        thread(both, project),
        message(both, "both-assistant", "assistant", "needle from the answer", { minute: 3 }),
        message(both, "both-user-old", "user", "older needle question", { minute: 1 }),
        message(both, "both-user-new", "user", "newer needle question", { minute: 2 }),
        thread(assistantOnly, project),
        message(assistantOnly, "assistant-only", "assistant", "needle in an answer"),
        message(assistantOnly, "assistant-streaming", "user", "needle still typing", {
          streaming: true,
        }),
        message(assistantOnly, "assistant-system", "system", "needle system prompt"),
        thread(ThreadId.make("thread:archived"), project, { archivedAt: at(1) }),
        message(ThreadId.make("thread:archived"), "archived", "user", "needle archived"),
        thread(ThreadId.make("thread:deleted"), project, { deletedAt: at(1) }),
        message(ThreadId.make("thread:deleted"), "deleted", "user", "needle deleted"),
        thread(ThreadId.make("thread:orphaned"), deletedProject),
        message(ThreadId.make("thread:orphaned"), "orphaned", "user", "needle orphaned"),
      ];
      yield* Effect.forEach(events, projections.apply, { discard: true });

      const result = yield* search.search({ query: "NEEDLE", limit: 20 });
      assert.deepEqual(
        result.matches
          .map((match) => [match.threadId, match.source, match.snippet, match.messageId])
          .toSorted(([left], [right]) => String(left).localeCompare(String(right))),
        [
          [assistantOnly, "assistant", "needle in an answer", "assistant-only"],
          [both, "user", "newer needle question", "both-user-new"],
        ],
      );
      assert.lengthOf((yield* search.search({ query: "needle", limit: 1 })).matches, 1);
      assert.deepEqual((yield* search.search({ query: "ne%le" })).matches, []);
    }),
  );

  it.effect("indexes a message when it finishes streaming and follows later edits", () =>
    Effect.gen(function* () {
      const projections = yield* ProjectionStore.ProjectionStoreV2;
      const search = yield* ThreadSearch.ThreadSearch;
      const project = ProjectId.make("project:search-sync");
      const threadId = ThreadId.make("thread:sync");
      yield* createProject(project);
      yield* projections.apply(thread(threadId, project));
      const threadIds = (query: string) =>
        search.search({ query }).pipe(Effect.map(({ matches }) => matches.map((m) => m.threadId)));

      yield* projections.apply(
        message(threadId, "sync", "assistant", "streaming draft", { streaming: true }),
      );
      assert.deepEqual(yield* threadIds("draft"), []);

      yield* projections.apply(message(threadId, "sync", "assistant", "finished answer"));
      assert.deepEqual(yield* threadIds("finished"), [threadId]);

      yield* projections.apply(message(threadId, "sync", "assistant", "edited reply"));
      assert.deepEqual(yield* threadIds("finished"), []);
      assert.deepEqual(yield* threadIds("edited"), [threadId]);
    }),
  );

  it.effect("matches inside identifiers and skips hidden threads and short tokens", () =>
    Effect.gen(function* () {
      const projections = yield* ProjectionStore.ProjectionStoreV2;
      const search = yield* ThreadSearch.ThreadSearch;
      const project = ProjectId.make("project:search-tokens");
      const parent = ThreadId.make("thread:tokens-parent");
      const subagent = ThreadId.make("thread:tokens-subagent");
      const sideChat = ThreadId.make("thread:tokens-side-chat");
      yield* createProject(project);
      yield* Effect.forEach(
        [
          thread(parent, project),
          message(parent, "parent", "user", "Rename ThreadSearchService before shipping"),
          message(
            parent,
            "webhook",
            "assistant",
            "Run it with https://relay.test/v1/hooks/0123456789abcdef/scheduled-task:7f3a9c1e/whk_secretvalue",
          ),
          thread(subagent, project, { subagentOf: parent }),
          message(subagent, "subagent", "assistant", "ThreadSearchService renamed"),
          thread(sideChat, project, { sideChatOf: parent, title: "ThreadSearchService question" }),
          message(sideChat, "side-chat", "user", "Why rename ThreadSearchService?"),
        ],
        projections.apply,
        { discard: true },
      );

      const result = yield* search.search({ query: "search servi" });
      assert.deepEqual(
        result.matches.map((match) => [match.threadId, match.snippet]),
        [[parent, "Rename ThreadSearchService before shipping"]],
      );
      // A snippet cut inside a webhook URL shows its token as withheld, and the token is not searchable.
      assert.deepEqual(
        (yield* search.search({ query: "7f3a9c1e" })).matches.map((match) => match.snippet),
        ["…89abcdef/scheduled-task:7f3a9c1e/[withheld]"],
      );
      assert.deepEqual((yield* search.search({ query: "whk_secretvalue" })).matches, []);
      // "ab" alone cannot use the index; with a longer token it narrows the hits.
      assert.deepEqual((yield* search.search({ query: "ab" })).matches, []);
      assert.lengthOf((yield* search.search({ query: "renam be" })).matches, 1);
      assert.lengthOf((yield* search.search({ query: "renam ab" })).matches, 0);
    }),
  );
  // loom: the index-writes test dropped with 069's index (1065), which Loom never reads.

  it.effect(
    "excludes remote delegates, workflow steps, and departed moves from message and title search",
    () =>
      Effect.gen(function* () {
        const projections = yield* ProjectionStore.ProjectionStoreV2;
        const search = yield* ThreadSearch.ThreadSearch;
        const project = ProjectId.make("project:search-excluded-kinds");
        const listed = ThreadId.make("thread:listed-pelican");
        const delegate = ThreadId.make("thread:delegate-pelican");
        const workflow = ThreadId.make("thread:workflow-pelican");
        const departed = ThreadId.make("thread:departed-pelican");
        yield* createProject(project);
        yield* Effect.forEach(
          [
            thread(listed, project, { title: "Pelican rollout" }),
            message(listed, "listed-pelican", "assistant", "pelican payload ready"),
            thread(delegate, project, {
              title: "Pelican rollout",
              delegatedFrom: {
                environmentId: EnvironmentId.make("env-origin"),
                threadId: listed,
                title: "Pelican rollout",
              },
            }),
            message(delegate, "delegate-pelican", "assistant", "pelican payload ready"),
            thread(workflow, project, { title: "Pelican step", workflowStep: true }),
            message(workflow, "workflow-pelican", "assistant", "pelican payload ready"),
            thread(departed, project, { title: "Pelican rollout", departed: true }),
            message(departed, "departed-pelican", "assistant", "pelican payload ready"),
          ],
          projections.apply,
          { discard: true },
        );
        assert.deepEqual(
          (yield* search.search({ query: "pelican" })).matches.map((m) => m.threadId),
          [listed],
        );
        assert.deepEqual(
          (yield* search.searchThreads({ query: "pelican" })).matches.map((m) => m.threadId),
          [listed],
        );
      }),
  );

  it.effect("demotes untouched user-created scheduled threads below normal threads", () =>
    Effect.gen(function* () {
      const projections = yield* ProjectionStore.ProjectionStoreV2;
      const search = yield* ThreadSearch.ThreadSearch;
      const project = ProjectId.make("project:scheduled-demotion");
      const regular = ThreadId.make("thread:regular-plover");
      const scheduled = ThreadId.make("thread:scheduled-plover");
      yield* createProject(project);
      yield* Effect.forEach(
        [
          thread(regular, project),
          message(regular, "regular-plover", "assistant", "We updated plover routing.", {
            minute: 2,
          }),
          // User-created scheduled task stamps createdBy: "user" + scheduledTaskId on prompt.
          thread(scheduled, project, { createdBy: "user" }),
          message(scheduled, "sched-prompt", "user", "Run nightly check", {
            minute: 5,
            createdBy: "user",
            scheduledTaskId: "task-nightly",
          }),
          message(scheduled, "sched-plover", "assistant", "Nightly plover check passed.", {
            minute: 6,
          }),
        ],
        projections.apply,
        { discard: true },
      );
      const { matches } = yield* search.search({ query: "plover" });
      assert.deepEqual(
        matches.map((m) => m.threadId),
        [regular, scheduled],
      );
    }),
  );
});

it.layer(layerTest)("ThreadSearch filters before it ranks", (it) => {
  it.effect("finds a visible match behind hundreds of hidden or narrower hits", () =>
    Effect.gen(function* () {
      const projections = yield* ProjectionStore.ProjectionStoreV2;
      const search = yield* ThreadSearch.ThreadSearch;
      const project = ProjectId.make("project:crowded");
      const parent = ThreadId.make("thread:crowded-parent");
      const subagent = ThreadId.make("thread:crowded-subagent");
      const older = ThreadId.make("thread:crowded-older");
      yield* createProject(project);
      yield* Effect.forEach(
        [
          thread(parent, project),
          thread(subagent, project, { subagentOf: parent }),
          thread(older, project),
          ...Array.from({ length: 450 }, (_, index) =>
            message(subagent, `subagent-${index}`, "assistant", "needle needle"),
          ),
          ...Array.from({ length: 450 }, (_, index) =>
            message(older, `older-${index}`, "assistant", "pnpm 11 pnpm"),
          ),
          message(parent, "parent-needle", "user", "a needle in a long haystack of other words"),
          // Agent-written notices in user messages are not indexed, so they never read as "You".
          message(older, "older-notice", "user", "needle update from a watched pull request", {
            createdBy: "agent",
          }),
          message(parent, "parent-pnpm", "user", "moved the repo to pnpm 12 today"),
        ],
        projections.apply,
        { discard: true },
      );

      const threadIds = (query: string) =>
        search.search({ query }).pipe(Effect.map(({ matches }) => matches.map((m) => m.threadId)));
      assert.deepEqual(yield* threadIds("needle"), [parent]);
      assert.deepEqual(yield* threadIds("pnpm 12"), [parent]);
    }),
  );

  // loom: the apostrophe-folding test dropped with 069's index (1065), which Loom never reads.

  it.effect("matches messages as they read, with links as their text", () =>
    Effect.gen(function* () {
      const projections = yield* ProjectionStore.ProjectionStoreV2;
      const search = yield* ThreadSearch.ThreadSearch;
      const project = ProjectId.make("project:heron");
      const labeled = ThreadId.make("thread:heron-label");
      const addressOnly = ThreadId.make("thread:heron-address");
      const mention = ThreadId.make("thread:heron-mention");
      const escaped = ThreadId.make("thread:heron-escaped");
      yield* createProject(project);
      yield* Effect.forEach(
        [
          thread(labeled, project),
          message(labeled, "heron-label", "assistant", "See [the heron plan](https://x.dev/a) now"),
          thread(addressOnly, project),
          message(addressOnly, "heron-address", "user", "Read [this](https://heron.dev/b)"),
          thread(mention, project),
          message(
            mention,
            "heron-mention",
            "user",
            String.raw`Fix [\_\_init\_\_.py](pkg/__init__.py), [\_café\_.py](pkg/_caf%C3%A9_.py), [\~\~draft\~\~.md](./notes/~~draft~~.md), [&#91;TODO&#93;.md](notes/%5BTODO%5D.md), and [\&#91;lit\&#93;.md](./notes/%26%2391;lit%26%2393;.md)`,
          ),
          thread(escaped, project),
          message(
            escaped,
            "heron-citations",
            "assistant",
            String.raw`Updated [posts.\$postId.tsx](<src/routes/posts.$postId.tsx#L12>) and [\[\[...slug\]\].tsx](<src/pages/[[...slug]].tsx#L1>)`,
          ),
          message(
            escaped,
            "heron-controls",
            "user",
            String.raw`See \[kept](https://esc.dev/x), [v1\.2 \#3](https://release.dev/n) and [\[fix\](retention)](t3-thread://v1/t2)`,
          ),
          message(
            escaped,
            "heron-badge",
            "user",
            String.raw`Open [![\_badge\_](https://img.example/badge-artwork.png)](https://docs.example/releases) now`,
          ),
          message(
            escaped,
            "heron-code",
            "user",
            "Open [\\_caption\\_ `[sample](literalneedle)` now](https://example.test/outerneedle).",
          ),
          message(
            escaped,
            "heron-code-cr",
            "user",
            "See [\\_first\\_ `one](https://example.test/firsthidden).\r\rSee [\\_secondparagraph\\_ `two](https://example.test/secondhidden).",
          ),
          message(
            escaped,
            "heron-nested-tails",
            "user",
            String.raw`Inspect [\_\_nested\_\_.py](https://example.test/Foo_(bar_(baz))) and [quoted-plan](https://example.test/double-hidden "say \"v2\"") now`,
          ),
          message(escaped, "heron-multiline-tail", "user", "Keep [c](https://x.dev/multi-kept\n)"),
        ],
        projections.apply,
        { discard: true },
      );
      const { matches } = yield* search.search({ query: "heron" });
      assert.deepEqual(
        matches.map((match) => [match.threadId, match.snippet]),
        [[labeled, "See the heron plan now"]],
      );
      for (const query of [
        "__init__.py",
        "_café_.py",
        "~~draft~~.md",
        "[TODO",
        "[TODO].md",
        "&#91;lit&#93;.md",
      ]) {
        const mentions = yield* search.search({ query });
        assert.deepEqual(
          mentions.matches.map((match) => [match.threadId, match.snippet.includes(query)]),
          [[mention, true]],
        );
      }
      assert.deepEqual((yield* search.search({ query: "[lit" })).matches, []);
      for (const [query, expectedSnippetPart] of [
        ["posts.$postId.tsx", "posts.$postId.tsx"],
        ["[[...slug]].tsx", "[[...slug]].tsx"],
        ["esc.dev", String.raw`\[kept](https://esc.dev/x)`],
        ["retention", "[fix](retention)"],
        ["v1.2 #3", "v1.2 #3"],
        ["_badge_", "Open _badge_ now"],
        ["_caption_", "_caption_"],
        ["literalneedle", "[sample](literalneedle)"],
        ["_secondparagraph_", "_secondparagraph_"],
        ["__nested__.py", "Inspect __nested__.py and quoted-plan now"],
        ["multi-kept", "[c](https://x.dev/multi-kept )"],
      ] as const) {
        const hits = (yield* search.search({ query })).matches;
        assert.deepEqual(
          hits.map((match) => match.threadId),
          [escaped],
          query,
        );
        assert.isTrue(
          hits[0]!.snippet.includes(expectedSnippetPart),
          `${query}: expected ${hits[0]!.snippet} to include ${expectedSnippetPart}`,
        );
      }
      for (const hidden of [
        "src/pages",
        "src/routes",
        "t3-thread",
        "release.dev",
        "badge-artwork",
        "docs.example",
        "outerneedle",
        "firsthidden",
        "secondhidden",
        "bar_(baz)",
        "double-hidden",
      ]) {
        assert.deepEqual((yield* search.search({ query: hidden })).matches, [], hidden);
      }
    }),
  );

  // loom: the newest-10,000-index-hits test dropped with 069's index (1065), which Loom never reads.
});

// loom: the scripts and no-index tests dropped with 069's index (1065), which Loom never reads.

it.layer(layerTest)("ThreadSearch.searchOlderSettled", (it) => {
  it.effect("returns older settled title matches in scope, then older message hits", () =>
    Effect.gen(function* () {
      const projections = yield* ProjectionStore.ProjectionStoreV2;
      const search = yield* ThreadSearch.ThreadSearch;
      const project = ProjectId.make("project:kestrel");
      const other = ProjectId.make("project:kestrel-other");
      yield* createProject(project);
      yield* createProject(other);
      const id = (name: string) => ThreadId.make(`thread:kestrel-${name}`);
      const old = at(10);
      yield* Effect.forEach(
        [
          thread(id("old"), project, { title: "Kestrel nest", settledAt: old }),
          thread(id("recent"), project, { title: "Kestrel nest", settledAt: at(50) }),
          thread(id("open"), project, { title: "Kestrel nest" }),
          thread(id("child"), project, { title: "Kestrel nest", subagentOf: id("old") }),
          thread(id("elsewhere"), other, { title: "Kestrel nest", settledAt: old }),
          thread(id("note"), project, { title: "Unrelated", settledAt: old }),
          thread(id("new-note"), project, { title: "Unrelated", settledAt: at(50) }),
          thread(id("archived"), project, {
            title: "Kestrel nest",
            settledAt: old,
            archivedAt: old,
          }),
          thread(id("archived-note"), project, {
            title: "Unrelated",
            settledAt: old,
            archivedAt: old,
          }),
        ],
        projections.apply,
        { discard: true },
      );
      const before = DateTime.formatIso(at(30));
      const messageThreadIds = [id("new-note"), id("note"), id("archived-note"), id("old")];
      assert.sameMembers(
        [...(yield* search.searchOlderSettled({ query: "kestrel", before, messageThreadIds }))],
        [id("old"), id("elsewhere"), id("note")],
      );
      // The scope applies to titles and message hits; message hits follow the titles in order.
      assert.deepEqual(
        yield* search.searchOlderSettled({
          query: "kestrel",
          before,
          projectIds: [project],
          messageThreadIds: [id("elsewhere"), ...messageThreadIds],
        }),
        [id("old"), id("note")],
      );
      // A palette also matches the environment's name.
      assert.include(
        yield* search.searchOlderSettled({
          query: "laptop unrelated",
          before,
          environmentLabel: "Laptop",
          messageThreadIds: [],
        }),
        id("note"),
      );
      // A thread linked to the issue a query names comes before one that only mentions it.
      yield* Effect.forEach(
        [
          thread(id("mentions-issue"), project, { title: "Kestrel 41 notes", settledAt: old }),
          thread(id("linked-issue"), project, {
            title: "Weekly notes",
            settledAt: old,
            issues: [
              {
                tracker: IssueTrackerKind.make("github"),
                host: "github.com",
                scope: "pingdotgg/t3code",
                key: "41",
                projectId: project,
                url: "https://github.com/pingdotgg/t3code/issues/41",
                source: "manual",
                linkedAt: DateTime.formatIso(old),
                displayKey: "#41",
                title: "Crash on start",
              },
            ],
          }),
        ],
        projections.apply,
        { discard: true },
      );
      assert.deepEqual(
        yield* search.searchOlderSettled({ query: "#41", before, messageThreadIds: [] }),
        [id("linked-issue"), id("mentions-issue")],
      );
    }),
  );
});

it.layer(layerTest)("ThreadSearch.searchThreadsWithOlderSettledRows", (it) => {
  it.effect("adds older settled rows to message hits, or alone for titles only", () =>
    Effect.gen(function* () {
      const projections = yield* ProjectionStore.ProjectionStoreV2;
      const search = yield* ThreadSearch.ThreadSearch;
      const sql = yield* SqlClient.SqlClient;
      const project = ProjectId.make("project:plover");
      const otherProject = ProjectId.make("project:plover-other");
      yield* createProject(project);
      yield* createProject(otherProject);
      const old = ThreadId.make("thread:plover-old");
      const recent = ThreadId.make("thread:plover-recent");
      yield* Effect.forEach(
        [
          thread(old, project, { title: "Plover nest", settledAt: at(10) }),
          thread(recent, project, { title: "Plover nest", settledAt: at(50) }),
          message(recent, "plover-note", "user", "a plover note", { minute: 2 }),
        ],
        projections.apply,
        { discard: true },
      );
      const run = (request: { readonly titlesOnly?: boolean }) =>
        ThreadSearch.searchThreadsWithOlderSettledRows({
          request: { query: "plover", olderSettledBefore: DateTime.formatIso(at(30)), ...request },
          search: search.search,
          searchOlderSettled: search.searchOlderSettled,
          sql,
          readThreads: (threadIds) =>
            projections.readShellSnapshot({ location: "active", threadIds }),
          latestSequence: Effect.succeed(7),
        });
      const withMessages = yield* run({});
      assert.deepEqual(
        withMessages.matches.map((match) => match.threadId),
        [recent],
      );
      assert.equal(withMessages.snapshotSequence, 7);
      assert.deepEqual(
        withMessages.threads?.map((row) => row.id),
        [old],
      );
      const titles = yield* run({ titlesOnly: true });
      assert.deepEqual(titles.matches, []);
      assert.deepEqual(
        titles.threads?.map((row) => row.id),
        [old],
      );
      yield* Effect.forEach(
        Array.from({ length: 50 }, (_, index) => {
          const other = ThreadId.make(`thread:plover-other-${index}`);
          return [
            thread(other, otherProject),
            message(other, `plover-other-${index}`, "user", "plover", { minute: 3 }),
          ];
        }).flat(),
        projections.apply,
        { discard: true },
      );
      const searchMessages = (projectIds?: ReadonlyArray<ProjectId>) =>
        ThreadSearch.searchThreadsWithOlderSettledRows({
          request: { query: "plover", ...(projectIds === undefined ? {} : { projectIds }) },
          search: search.search,
          searchOlderSettled: search.searchOlderSettled,
          sql,
          readThreads: (threadIds) =>
            projections.readShellSnapshot({ location: "active", threadIds }),
          latestSequence: Effect.succeed(7),
        });
      // Without the cut it is the plain message search.
      const unscoped = yield* searchMessages();
      assert.isUndefined(unscoped.threads);
      assert.lengthOf(unscoped.matches, 50);
      assert.notInclude(
        unscoped.matches.map((match) => match.threadId),
        recent,
      );
      assert.deepEqual(
        (yield* searchMessages([project])).matches.map((match) => match.threadId),
        [recent],
      );
      assert.deepEqual((yield* searchMessages([])).matches, []);
    }),
  );
});

it.layer(layerTest)("ThreadSearch.searchThreads", (it) => {
  it.effect("ranks title matches like the palette, then message matches, within one project", () =>
    Effect.gen(function* () {
      const projections = yield* ProjectionStore.ProjectionStoreV2;
      const search = yield* ThreadSearch.ThreadSearch;
      const project = ProjectId.make("project:titles");
      const otherProject = ProjectId.make("project:titles-other");
      yield* createProject(project);
      yield* createProject(otherProject);
      const wordStart = ThreadId.make("thread:word-start");
      const midWord = ThreadId.make("thread:mid-word");
      const messageOnly = ThreadId.make("thread:message-only");
      const elsewhere = ThreadId.make("thread:elsewhere");
      yield* Effect.forEach(
        [
          thread(midWord, project, { title: "Fix oauth redirect" }),
          thread(wordStart, project, { title: "Clean up auth tokens" }),
          thread(messageOnly, project, { title: "Unrelated" }),
          message(messageOnly, "message-only", "user", "the auth flow broke again"),
          thread(elsewhere, otherProject, { title: "Auth everywhere" }),
        ],
        projections.apply,
        { discard: true },
      );

      // Stronger message hits in another project must not use up this project's limit.
      yield* Effect.forEach(
        Array.from({ length: 55 }, (_, index) => {
          const busy = ThreadId.make(`thread:elsewhere-${index}`);
          return [
            thread(busy, otherProject),
            message(busy, `elsewhere-${index}`, "user", "auth auth auth"),
          ];
        }).flat(),
        projections.apply,
        { discard: true },
      );
      const result = yield* search.searchThreads({ query: "auth", projectId: project, limit: 3 });
      assert.deepEqual(
        result.matches.map((match) => [match.threadId, match.source]),
        [
          [wordStart, "title"],
          [midWord, "title"],
          [messageOnly, "user"],
        ],
      );
      // With one slot, an exact title keeps it.
      assert.deepEqual(
        (yield* search.searchThreads({ query: "auth", projectId: project, limit: 1 })).matches.map(
          (match) => match.threadId,
        ),
        [wordStart],
      );
      // Exact matching finds nothing, so one typo is forgiven.
      assert.deepEqual(
        (yield* search.searchThreads({ query: "tokesn", projectId: project })).matches.map(
          (match) => match.title,
        ),
        ["Clean up auth tokens"],
      );
    }),
  );
});

it.effect("starts snippets a few words before the match so one line shows it", () =>
  Effect.sync(() => {
    const snippet = (text: string, word: string) =>
      ThreadSearch.buildSearchSnippet(text, text.indexOf(word));
    const long = `${"lead ".repeat(60)}the NEEDLE sits here ${"tail ".repeat(60)}`;
    const cut = snippet(long, "NEEDLE");
    assert.isAtMost(cut.length, 240);
    assert.match(cut, /^…(lead ){2,4}the NEEDLE sits here/);
    assert.isTrue(cut.endsWith("…"));
    // Whitespace collapses only in the shown part, so the offset still lands.
    assert.match(snippet(`${"word\n\n  ".repeat(60)}un café`, "café"), /un café$/);
    // A cut never splits an emoji's surrogate pair.
    assert.notMatch(
      snippet(`x${"🚀".repeat(200)}needle`, "needle"),
      /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/,
    );
    assert.equal(snippet(`needle${" ".repeat(473)}🚀 tail`, "needle"), "needle 🚀…");
    assert.equal(snippet(`match${" ".repeat(474)}🇺🇸 🇫🇷 rest`, "match"), "match 🇺🇸…");
    assert.equal(snippet(`match${" ".repeat(470)}👨‍👩‍👧 rest`, "match"), "match 👨‍👩‍👧…");
    assert.equal(snippet(`needle${" ".repeat(473)}\r\n`, "needle"), "needle");
    // Nor before a mark or skin tone that would lose the character it belongs to.
    const thai = "ภาษาไทยเขียนต่อกันไม่เว้นวรรคระหว่างคำนะค้นหาคำนี้";
    assert.equal(snippet(thai, "ค้นหา"), "…นไม่เว้นวรรคระหว่างคำนะค้นหาคำนี้");
    assert.equal(snippet(`${"👍🏽".repeat(10)}OKneedle`, "needle"), `…${"👍🏽".repeat(5)}OKneedle`);
    assert.equal(snippet(`x${"👩‍💻".repeat(6)}--needle`, "needle"), `…${"👩‍💻".repeat(4)}--needle`);
    assert.equal(snippet(`start${"🇨🇦".repeat(8)}--needle`, "needle"), `…${"🇨🇦".repeat(5)}--needle`);
    assert.match(snippet(`${"\u0600".repeat(300)}needle`, "needle"), /needle/);
    // Nor after half a flag or a joined emoji, which would draw as a different character.
    const flagCut = snippet(`needle${"a".repeat(230)}🇧🇩 tail`, "needle");
    assert.equal(flagCut, `needle${"a".repeat(230)}…`);
    const familyCut = snippet(`needle${"a".repeat(228)}👨\u200d👩\u200d👧 tail`, "needle");
    assert.equal(familyCut, `needle${"a".repeat(228)}…`);
    // Emphasis and code marks go, as the thread shows the text.
    assert.equal(
      ThreadSearch.buildSearchSnippet("Use **bold** and `code` here", 0),
      "Use bold and code here",
    );
    assert.equal(ThreadSearch.buildSearchSnippet("Call __init__ first", 0), "Call __init__ first");
    // Stars that are not a bold pair stay: in code, around spaces, or alone in a glob.
    assert.equal(
      ThreadSearch.buildSearchSnippet("Lint `src/**/*.ts` and **/*.tsx files", 0),
      "Lint src/**/*.ts and **/*.tsx files",
    );
    assert.equal(
      ThreadSearch.buildSearchSnippet("Is `2**10` or 2 ** 10 slow, **really**?", 0),
      "Is 2**10 or 2 ** 10 slow, really?",
    );
    assert.equal(
      ThreadSearch.buildSearchSnippet("```py\nf(**kwargs)\n```\n\n**/a and **b**", 0),
      "py f(**kwargs) **/a and b",
    );
    // A bold span reaching past either end of the excerpt still loses its marks.
    const longBold = `**needle ${"important text ".repeat(40)}end**`;
    assert.match(snippet(longBold, "needle"), /^needle important text /);
    assert.equal(
      snippet(`Remember: **always run the formatter before the needle change** ok`, "needle"),
      "…formatter before the needle change ok",
    );
    assert.equal(
      snippet(`\`f(**a, ${"x".repeat(40)} needle **b)\` ok`, "needle"),
      "…needle **b) ok",
    );
    // Short text still moves a late match into view.
    assert.equal(snippet(`${"word ".repeat(20)}needle`, "needle"), "…word word word word needle");
  }),
);

it.effect("searches on the reader worker while the writer is busy", () =>
  Effect.gen(function* () {
    const fileSystem = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const directory = yield* fileSystem.makeTempDirectoryScoped({ prefix: "t3-thread-search-" });
    const layerFile = Layer.mergeAll(
      ThreadSearch.layer,
      ProjectionStore.layer.pipe(Layer.provide(NodeCrypto.layerDigest)),
      ProjectStore.layer,
    ).pipe(
      Layer.provideMerge(SqlitePersistence.layerFromPath(path.join(directory, "state.sqlite"))),
      Layer.provide(NodeServices.layer),
    );

    yield* Effect.gen(function* () {
      const projections = yield* ProjectionStore.ProjectionStoreV2;
      const search = yield* ThreadSearch.ThreadSearch;
      const sql = yield* SqlClient.SqlClient;
      const project = ProjectId.make("project:search-reader");
      const threadId = ThreadId.make("thread:reader");
      yield* createProject(project);
      yield* Effect.forEach(
        [thread(threadId, project), message(threadId, "reader", "user", "needle on the reader")],
        projections.apply,
        { discard: true },
      );

      const writerHeld = yield* Deferred.make<void>();
      const releaseWriter = yield* Deferred.make<void>();
      const writer = yield* Effect.forkChild(
        sql.withTransaction(
          Deferred.succeed(writerHeld, undefined).pipe(
            Effect.andThen(Deferred.await(releaseWriter)),
          ),
        ),
      );
      yield* Deferred.await(writerHeld);
      const result = yield* search.search({ query: "needle" });
      yield* Deferred.succeed(releaseWriter, undefined);
      yield* Fiber.join(writer);

      assert.deepEqual(
        result.matches.map((match) => match.threadId),
        [threadId],
      );
    }).pipe(Effect.provide(layerFile));
  }).pipe(Effect.scoped, Effect.provide(NodeServices.layer)),
);
