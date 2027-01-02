/**
 * Dev fixture seeder: a realistic Loom workstream written offline through the real V2 orchestrator,
 * never direct SQL. A stub adapter completes turns with real checkpoints, and it exits only once
 * nothing is left to send, so a server booted on the home starts no pi. Run: `vp run dev:seed`.
 *
 * @module dev/seedWorkstream
 */
// Dev-only fixture tooling (not shipped): plain Error/Date/JSON and node:fs keep
// the seeder legible, matching `scripts/*.ts`.
// oxlint-disable effecttsgo/node-builtin-import, effecttsgo/global-error-in-effect-failure, effecttsgo/global-date, effecttsgo/global-json-in-effect
import * as NodeChildProcess from "node:child_process";
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";

import * as NodeRuntime from "@effect/platform-node/NodeRuntime";
import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import {
  CommandId,
  GoalTaskId,
  MessageId,
  ProviderThreadId,
  ProviderTurnId,
  TurnItemId,
  type ThreadId,
} from "@t3tools/contracts/baseSchemas";
import { PI_DEFAULT_MODEL } from "@t3tools/contracts/model";
import type { OrchestrationV2Notification } from "@t3tools/contracts/orchestrationV2";
import type { LoomMessageFields, WorkstreamRoute } from "@t3tools/contracts/orchestrationV2.loom";
import { ProviderDriverKind, ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import * as Console from "effect/Console";
import * as DateTime from "effect/DateTime";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as PubSub from "effect/PubSub";
import * as References from "effect/References";
import * as Stream from "effect/Stream";
import * as SqlClient from "effect/sql/SqlClient";

import * as ServerSecretStore from "../auth/ServerSecretStore.ts";
import * as ManagedPolicy from "../policy/ManagedPolicy.ts";
import * as ServerConfig from "../config.ts";
import {
  dispatchServerCommand,
  readPassInput,
  runReDrivePass,
} from "../loom/orchestration/redrive.ts";
import { wakeNotification } from "../loom/orchestration/dispatcher/controlMessage.ts";
import { makeGateLegComposer } from "../loom/orchestration/dispatcher/gateLegs.ts";
import {
  WorkstreamDispatcher,
  WorkstreamDispatcherLive,
} from "../loom/orchestration/dispatcher/WorkstreamDispatcher.ts";
import * as GitWorkflowService from "../git/GitWorkflowService.ts";
import * as WorktreeSetupTracker from "../project/WorktreeSetupTracker.ts";
import * as GitVcsDriver from "../vcs/GitVcsDriver.ts";
import * as TerminalManager from "../terminal/Manager.ts";
import * as ThreadLaunchService from "../orchestration-v2/ThreadLaunchService.ts";
import * as LoomStore from "../loom/projection/LoomStore.ts";
import { CodexProviderCapabilities } from "../orchestration-v2/Adapters/CodexAdapterSupport.ts";
import * as CommandReceiptStore from "../orchestration-v2/CommandReceiptStore.ts";
import * as Orchestrator from "../orchestration-v2/Orchestrator.ts";
import type {
  ProviderAdapter,
  ProviderAdapterEvent,
} from "@t3tools/provider-core/server/ProviderAdapter";
import * as ProviderAdapterRegistry from "../orchestration-v2/ProviderAdapterRegistry.ts";
import * as RuntimeLayer from "../orchestration-v2/runtimeLayer.ts";
import * as ProviderReplayHarness from "../../testkit/ProviderReplayHarness.ts";
import { layerConfig as SqlitePersistenceLayerLive } from "../persistence/Sqlite.ts";
import * as ProjectEnrichmentService from "../project/ProjectEnrichmentService.ts";
import * as ProjectService from "../project/ProjectService.ts";
import * as ServerSettings from "../serverSettings.ts";
import * as WorkspacePaths from "../workspace/WorkspacePaths.ts";
import { buildSeedConfig } from "./seedConfig.ts";
import { LOOM_SEED, loomSeedControlMessages } from "@t3tools/shared/loomSeedFixture.loom";

// Stable ids (shared with the web preview fixtures): a re-run against a fresh
// home reproduces the fixture, and a seeded home is refused.
export const SEED = {
  ...LOOM_SEED.threads,
  projectId: LOOM_SEED.projectId,
  goalId: LOOM_SEED.goalId,
};

const driver = ProviderDriverKind.make("pi");
const instanceId = ProviderInstanceId.make("pi");
const MODEL_SELECTION = { instanceId, model: PI_DEFAULT_MODEL };
const taskId = (n: number) => GoalTaskId.make(`00000000-0000-4000-8000-00000000000${n}`);

// LOOM_THREAD_ID cleared: an agent's git shim would add the seeding agent's own trailer.
const runGit = (cwd: string, args: ReadonlyArray<string>) =>
  NodeChildProcess.execFileSync("git", args, {
    cwd,
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, LOOM_THREAD_ID: "" },
  });

/** A turn whose message carries `[seed-consult:<threadId>]` answers it with a consult card. */
const SEED_CONSULT = /\[seed-consult:([^\]]+)\]/g;
const SEED_CONSULT_QUESTION = "Which config keys does the loader own, and which stay with the CLI?";
const SEED_CONSULT_ANSWER = "The loader owns `paths.*` and `limits.*`; the CLI keeps its flags.";

/** `[seed-edit:<path>]` appends a line to the file with a recorded edit-tool call. */
const SEED_EDIT = /\[seed-edit:([^\]]+)\]/g;
/** `[seed-delete:<path>]` deletes the file, so a branch holds a change with no added line. */
const SEED_DELETE = /\[seed-delete:([^\]]+)\]/g;
/** `[seed-stage:<path>]` adds a file another thread wrote to this turn's commit, unedited. */
const SEED_STAGE = /\[seed-stage:([^\]]+)\]/g;
/** `[seed-cosign:<threadId>]` adds a second `Loom-Thread` trailer, as a squash or amend does. */
const SEED_COSIGN = /\[seed-cosign:([^\]]+)\]/g;
/** `[seed-commit]` commits the turn's edits under the thread's `Loom-Thread` trailer. */
const SEED_COMMIT = "[seed-commit]";

/**
 * A turn held open after it starts, so a sibling's turn can edit the shared checkout inside it
 * (plans/sub-thread-diffs-and-isolation/intent.mdx §2). Keyed by thread; the seed registers it.
 */
const seedHolds = new Map<
  ThreadId,
  { readonly started: Deferred.Deferred<void>; readonly release: Deferred.Deferred<void> }
>();

/**
 * An in-process pi stand-in: every turn appends a line to `seed-notes/<thread>.md`
 * in the run's checkout (so its checkpoint has a real diff), applies its edit and
 * commit markers, then completes with one assistant message, after a
 * `consult_thread` call per consult marker. No provider process exists.
 */
const seedAdapter: ProviderAdapter["Service"] = {
  instanceId,
  driver,
  getCapabilities: () => Effect.succeed(CodexProviderCapabilities),
  planSelectionTransition: () => Effect.succeed({ type: "apply_on_next_turn" }),
  openSession: Effect.fn("seedWorkstream.seedAdapter.openSession")(function* (sessionInput) {
    const events = yield* PubSub.unbounded<ProviderAdapterEvent>();
    const now = yield* DateTime.now;
    const unused = () => Effect.die("unused by the dev seed");
    return {
      instanceId,
      driver,
      providerSessionId: sessionInput.providerSessionId,
      providerSession: {
        id: sessionInput.providerSessionId,
        driver,
        providerInstanceId: instanceId,
        status: "ready",
        cwd: sessionInput.runtimePolicy.cwd ?? process.cwd(),
        model: MODEL_SELECTION.model,
        capabilities: CodexProviderCapabilities,
        createdAt: now,
        updatedAt: now,
        lastError: null,
      },
      events: Stream.fromPubSub(events),
      ensureThread: (threadInput) =>
        Effect.map(DateTime.now, (createdAt) => ({
          id: ProviderThreadId.make(`provider-thread:seed:${threadInput.threadId}`),
          driver,
          providerInstanceId: instanceId,
          providerSessionId: sessionInput.providerSessionId,
          appThreadId: threadInput.threadId,
          ownerNodeId: null,
          // No native session exists: a real pi turn later starts a fresh one.
          nativeThreadRef: null,
          nativeConversationHeadRef: null,
          status: "idle" as const,
          firstRunOrdinal: null,
          lastRunOrdinal: null,
          handoffIds: [],
          forkedFrom: null,
          createdAt,
          updatedAt: createdAt,
        })),
      resumeThread: ({ providerThread }) => Effect.succeed(providerThread),
      startTurn: Effect.fn("seedWorkstream.startTurn")(function* (turn) {
        const cwd = turn.runtimePolicy.cwd ?? turn.appThread.worktreePath;
        if (cwd !== null) {
          const notes = NodePath.join(cwd, "seed-notes", `${turn.threadId}.md`);
          NodeFS.mkdirSync(NodePath.dirname(notes), { recursive: true });
          NodeFS.appendFileSync(
            notes,
            `- run ${turn.runOrdinal}: ${turn.message.text.split("\n")[0]}\n`,
          );
        }
        const edited = [...turn.message.text.matchAll(SEED_EDIT)].map(([, file]) => file!);
        const deleted = [...turn.message.text.matchAll(SEED_DELETE)].map(([, file]) => file!);
        const staged = [...turn.message.text.matchAll(SEED_STAGE)].map(([, file]) => file!);
        const cosigners = [...turn.message.text.matchAll(SEED_COSIGN)].map(([, id]) => id!);
        if (cwd !== null) {
          for (const file of deleted) NodeFS.rmSync(NodePath.join(cwd, file), { force: true });
          for (const file of edited) {
            NodeFS.mkdirSync(NodePath.dirname(NodePath.join(cwd, file)), { recursive: true });
            NodeFS.appendFileSync(
              NodePath.join(cwd, file),
              `// ${turn.threadId} run ${turn.runOrdinal}\n`,
            );
          }
          const committed = [...edited, ...deleted, ...staged];
          if (committed.length > 0 && turn.message.text.includes(SEED_COMMIT)) {
            runGit(cwd, ["add", "-A", "--", ...committed]);
            runGit(cwd, [
              "commit",
              "-m",
              turn.message.text.replace(/\[seed-[^\]]*\]\s*/g, "").split("\n")[0]!,
              ...[turn.threadId, ...cosigners].flatMap((id) => ["--trailer", `Loom-Thread: ${id}`]),
            ]);
          }
        }
        const at = yield* DateTime.now;
        const providerTurnId = ProviderTurnId.make(
          `provider-turn:seed:${turn.threadId}:${turn.runOrdinal}`,
        );
        const item = (n: number) => ({
          id: TurnItemId.make(`turn-item:seed:${turn.threadId}:${turn.runOrdinal}:${n}`),
          threadId: turn.threadId,
          runId: turn.runId,
          nodeId: turn.rootNodeId,
          providerThreadId: turn.providerThread.id,
          providerTurnId,
          nativeItemRef: null,
          parentItemId: null,
          ordinal: turn.runOrdinal * 100 + n,
          status: "completed" as const,
          title: null,
          startedAt: at,
          completedAt: at,
          updatedAt: at,
        });
        const consults = [...turn.message.text.matchAll(SEED_CONSULT)].map(([, target], index) => ({
          type: "turn_item.updated" as const,
          driver,
          turnItem: {
            ...item(10 + index),
            type: "dynamic_tool" as const,
            toolName: "mcp__t3-code__consult_thread",
            input: { threadId: target, question: SEED_CONSULT_QUESTION },
            output: SEED_CONSULT_ANSWER,
          },
        }));
        const edits = edited.map((file, index) => ({
          type: "turn_item.updated" as const,
          driver,
          turnItem: {
            ...item(30 + index),
            type: "file_change" as const,
            title: "edit",
            fileName: file,
            additions: 1,
            deletions: 0,
          },
        }));
        const hold = seedHolds.get(turn.threadId);
        if (hold !== undefined) yield* Deferred.succeed(hold.started, undefined);
        const finish = PubSub.publishAll(events, [
          ...consults,
          ...edits,
          // A context-window reading, so the web's context chip has a value (3d-4).
          {
            type: "provider_thread.updated",
            driver,
            providerThread: {
              ...turn.providerThread,
              contextUsage: {
                usedTokens: 18_000 + (turn.runOrdinal % 4) * 41_000,
                maxTokens: 200_000,
              },
              updatedAt: at,
            },
          },
          {
            type: "provider_turn.updated",
            driver,
            providerTurn: {
              id: providerTurnId,
              providerThreadId: turn.providerThread.id,
              nodeId: turn.rootNodeId,
              runAttemptId: turn.attemptId,
              nativeTurnRef: null,
              ordinal: turn.providerTurnOrdinal,
              status: "completed",
              startedAt: at,
              completedAt: at,
            },
          },
          {
            type: "turn_item.updated",
            driver,
            turnItem: {
              ...item(50),
              type: "assistant_message",
              messageId: MessageId.make(`message:seed:${turn.threadId}:${turn.runOrdinal}`),
              text: `Seed turn ${turn.runOrdinal}: noted in \`seed-notes/${turn.threadId}.md\`.`,
              streaming: false,
            },
          },
          {
            type: "turn.terminal",
            driver,
            providerThreadId: turn.providerThread.id,
            providerTurnId,
            runOrdinal: turn.runOrdinal,
            status: "completed",
            failure: null,
            threadDisposition: "reusable",
          },
        ]);
        if (hold === undefined) yield* finish;
        else yield* Effect.forkDetach(Deferred.await(hold.release).pipe(Effect.andThen(finish)));
      }),
      steerTurn: unused,
      interruptTurn: () => Effect.void,
      respondToRuntimeRequest: unused,
      readThreadSnapshot: unused,
      rollbackThread: unused,
      forkThread: unused,
    };
  }),
};

/** 3b's gate-leg composer (seam 6 notice kinds); the seed reads no reports, so no excerpt. */
const seedGateLeg = makeGateLegComposer(new Map());

const BLOCKING_RUN_STATUSES = new Set(["queued", "preparing", "starting", "running", "waiting"]);

const seedProgram = Effect.gen(function* () {
  const config = yield* ServerConfig.ServerConfig;
  const orchestrator = yield* Orchestrator.OrchestratorV2;
  const loomStore = yield* LoomStore.LoomStoreV2;
  const sql = yield* SqlClient.SqlClient;
  const workspaceRoot = NodePath.join(config.worktreesDir, "seed-workspace");
  const reportsDir = NodePath.join(config.stateDir, "workstream-reports");
  const briefsDir = NodePath.join(config.stateDir, "workstream-briefs");
  for (const dir of [reportsDir, briefsDir]) NodeFS.mkdirSync(dir, { recursive: true });
  const iso = () => new Date().toISOString();

  const dispatch = (command: Parameters<typeof orchestrator.dispatch>[0]) =>
    orchestrator
      .dispatch(command)
      .pipe(
        Effect.mapError(
          (cause) => new Error(`${command.type} (${command.commandId}) failed: ${cause.message}`),
        ),
      );

  /** Waits until the thread's runs (and the effects they enqueue) have finished. */
  const settle = Effect.fn("seedWorkstream.settle")(function* (threadId: ThreadId) {
    for (let attempt = 0; attempt < 2_000; attempt += 1) {
      const { runs } = yield* orchestrator.getThreadProjection(threadId);
      const [outbox] = yield* sql<{ open: number }>`
          SELECT count(*) AS open FROM orchestration_v2_effect_outbox
          WHERE status IN ('pending', 'running')
        `;
      if (outbox?.open === 0 && runs.every((run) => !BLOCKING_RUN_STATUSES.has(run.status)))
        return runs;
      yield* Effect.sleep("10 millis");
    }
    return yield* Effect.fail(new Error(`Thread ${threadId} did not settle.`));
  });

  const writeFile = (dir: string, name: string, body: string) => {
    const file = NodePath.join(dir, name);
    NodeFS.writeFileSync(file, body, "utf8");
    return file;
  };

  const message = (
    threadId: ThreadId,
    id: string,
    text: string,
    loom?: LoomMessageFields,
    human = false,
    notification?: OrchestrationV2Notification,
  ) =>
    dispatch({
      type: "message.dispatch",
      commandId: CommandId.make(id),
      threadId,
      messageId: MessageId.make(`message:${id}`),
      text,
      attachments: [],
      createdBy: human ? "user" : "agent",
      creationSource: human ? "web" : "server",
      dispatchMode: { type: human ? "start_immediately" : "queue_after_active" },
      ...(loom === undefined ? {} : { loom }),
      ...(notification === undefined ? {} : { notification }),
    }).pipe(Effect.andThen(settle(threadId)));

  const createRoot = Effect.fn("seedWorkstream.createRoot")(function* (
    threadId: ThreadId,
    title: string,
    anchorTaskId?: GoalTaskId,
  ) {
    yield* dispatch({
      type: "thread.create",
      commandId: CommandId.make(`seed:create:${threadId}`),
      threadId,
      projectId: SEED.projectId,
      title,
      modelSelection: MODEL_SELECTION,
      runtimeMode: "full-access",
      interactionMode: "default",
      branch: null,
      worktreePath: workspaceRoot,
      createdBy: "user",
      creationSource: "web",
    });
    // A root's first goal-set creates its sidecar row.
    yield* dispatch({
      type: "thread.goal.set",
      commandId: CommandId.make(`seed:goal:${threadId}`),
      threadId,
      createdAt: iso(),
      goalId: SEED.goalId,
      ...(anchorTaskId === undefined ? {} : { anchorTaskId }),
    });
  });

  const spawn = (input: {
    readonly threadId: ThreadId;
    readonly parent: ThreadId;
    readonly title: string;
    readonly role: string;
    readonly purpose: string;
    readonly brief?: boolean;
    readonly blockedBy?: ReadonlyArray<ThreadId>;
    readonly routes?: ReadonlyArray<WorkstreamRoute>;
    readonly anchorTaskId?: GoalTaskId;
    /** The parent turn that spawned it; siblings sharing one form a wave on the graph. */
    readonly spawnGeneration?: string;
  }) =>
    dispatch({
      type: "thread.spawn",
      commandId: CommandId.make(`seed:spawn:${input.threadId}`),
      threadId: input.threadId,
      createdAt: iso(),
      createdBy: "agent",
      creationSource: "mcp",
      parentThreadId: input.parent,
      projectId: SEED.projectId,
      title: input.title,
      modelSelection: MODEL_SELECTION,
      runtimeMode: "full-access",
      interactionMode: "default",
      branch: null,
      worktreePath: workspaceRoot,
      role: input.role,
      purpose: input.purpose,
      goalId: SEED.goalId,
      ...(input.brief === false
        ? {}
        : {
            kickoffBriefPath: writeFile(
              briefsDir,
              `${input.threadId}.md`,
              `# ${input.title}\n\n${input.purpose}\n\nSubmit with mcp__t3-code__workstream_submit when done.\n`,
            ),
          }),
      ...(input.blockedBy === undefined ? {} : { blockedBy: input.blockedBy }),
      ...(input.routes === undefined ? {} : { routes: input.routes }),
      ...(input.anchorTaskId === undefined ? {} : { anchorTaskId: input.anchorTaskId }),
      ...(input.spawnGeneration === undefined ? {} : { spawnGeneration: input.spawnGeneration }),
    });

  /** 3b's kickoff: the brief as the first message, origin kickoff, under 3b's command id. */
  const kickoff = (threadId: ThreadId) =>
    message(
      threadId,
      `server:workstream-kickoff:${threadId}`,
      `[T3 Workstream kickoff: your brief, written by your parent agent]\n\n${NodeFS.readFileSync(
        NodePath.join(briefsDir, `${threadId}.md`),
        "utf8",
      )}`,
      { origin: "kickoff" },
    );

  const submit = (
    threadId: ThreadId,
    outcome: string,
    report: string,
    extra: {
      readonly counts?: { mustFix: number; niceToHave: number };
      readonly rework?: ReadonlyArray<ThreadId>;
      readonly humanSteps?: ReadonlyArray<string>;
    } = {},
  ) =>
    dispatch({
      type: "thread.work.submit",
      commandId: CommandId.make(`seed:submit:${threadId}:${outcome}`),
      threadId,
      createdAt: iso(),
      reportPath: writeFile(reportsDir, `${threadId}.md`, report),
      outcome,
      ...extra,
    });

  /** A turn on `asker` consulting each target (its consult cards), the records the
   * graph reads, then later turns so the consult sits above the first screen. */
  const consultTurn = Effect.fn("seedWorkstream.consultTurn")(function* (
    asker: ThreadId,
    targets: ReadonlyArray<readonly [ThreadId, string]>,
  ) {
    yield* message(
      asker,
      `seed:consult:${asker}`,
      `${targets.map(([id]) => `[seed-consult:${id}]`).join(" ")} Check the config contract.`,
    );
    for (const [targetThreadId, targetTitle] of targets)
      yield* dispatch({
        type: "thread.consult.record",
        commandId: CommandId.make(`seed:consult-record:${asker}:${targetThreadId}`),
        threadId: asker,
        createdAt: iso(),
        targetThreadId,
        targetTitle,
        question: SEED_CONSULT_QUESTION,
        answer: SEED_CONSULT_ANSWER,
        resolved: true,
        durationMs: 42_000,
      });
    for (let step = 1; step <= 6; step += 1)
      yield* message(asker, `seed:after-consult:${asker}:${step}`, `Carry on (step ${step}).`);
  });

  const reDrive = readPassInput().pipe(
    Effect.flatMap((rows) => runReDrivePass(rows, seedGateLeg, dispatchServerCommand)),
    Effect.mapError((cause) => new Error(`re-drive pass failed: ${String(cause)}`)),
  );

  // goal + task tree (plain tables, LoomStoreV2)
  yield* loomStore.goals.upsert({
    id: SEED.goalId,
    projectId: SEED.projectId,
    slug: "workstream-fixture",
    title: "Render the workstream fixture",
    description:
      "A realistic Loom workstream: an orchestrator, a review gate mid-round, a quiescent child, a blocked dependent and a cancelled subtree.",
  });
  yield* loomStore.tasks.replaceTree(
    SEED.goalId,
    [
      { id: 0, parent: null, text: "Seed a realistic workstream fixture", done: true },
      { id: 1, parent: 0, text: "Write the threads through real commands", done: true },
      { id: 2, parent: null, text: "Verify the seeded surfaces", done: false },
      { id: 3, parent: 2, text: "Render every board column", done: false },
      { id: 4, parent: 3, text: "Confirm the task-to-thread chip on anchored rows", done: false },
      { id: 5, parent: 2, text: "Render every control card", done: false },
    ].map((task, position) => ({
      id: taskId(task.id),
      parentTaskId: task.parent === null ? null : taskId(task.parent),
      text: task.text,
      done: task.done,
      position,
    })),
  );

  // the orchestrator root
  yield* createRoot(SEED.root, "Deliver the workstream fixture", taskId(2));
  yield* message(
    SEED.root,
    "seed:root:human",
    "Seed the workstream fixture: a done coder, a review gate over two coders, a quiet researcher with a dependent, and a cancelled subtree.",
    undefined,
    true,
  );

  // done coder (anchored to a task, with a report)
  yield* spawn({
    threadId: SEED.coderDone,
    parent: SEED.root,
    title: "Add config loader",
    role: "coder",
    purpose: "Implement the configuration loader module.",
    anchorTaskId: taskId(4),
  });
  yield* kickoff(SEED.coderDone);
  // Consults the root orchestrator (bridges only) and a thread outside this graph.
  yield* consultTurn(SEED.coderDone, [
    [SEED.root, "Deliver the workstream fixture"],
    [SEED.needsGuidanceRoot, "Plan the migration (needs guidance)"],
  ]);
  // Its code lands in a commit naming it and the orchestrator (a squash), and its plan in one the
  // orchestrator alone makes: neither leaves a commit naming only this child.
  yield* message(
    SEED.coderDone,
    "seed:config:write",
    `[seed-edit:src/config.ts] [seed-cosign:${SEED.root}] [seed-commit] Add the config loader.`,
  );
  yield* message(
    SEED.coderDone,
    "seed:config:plan",
    "[seed-edit:docs/config-plan.md] Draft the plan.",
  );
  yield* message(
    SEED.root,
    "seed:root:commit-plan",
    "[seed-stage:docs/config-plan.md] [seed-commit] Commit the config plan.",
  );
  yield* submit(
    SEED.coderDone,
    "done",
    "# Config loader\n\nImplemented the loader module and wired it into startup.\n",
  );

  // gated trio, mid-round: the reviewer looped findings to the parser coder only, which holds
  // rework round 1; the lexer coder it also gates stays done and untouched
  yield* spawn({
    threadId: SEED.gateCoder,
    parent: SEED.root,
    title: "Parser with review gate",
    role: "coder",
    purpose: "Implement the parser; a reviewer gates it.",
    spawnGeneration: "seed-wave-gate",
  });
  yield* spawn({
    threadId: SEED.gateSibling,
    parent: SEED.root,
    title: "Lexer with review gate",
    role: "coder",
    purpose: "Implement the lexer; the same reviewer gates it with the parser.",
    spawnGeneration: "seed-wave-gate",
  });
  yield* spawn({
    threadId: SEED.gateReviewer,
    parent: SEED.root,
    title: "Review the parser",
    role: "reviewer",
    purpose: "Review the parser; loop findings back until clean.",
    blockedBy: [SEED.gateCoder, SEED.gateSibling],
    spawnGeneration: "seed-wave-gate",
    routes: [
      { on: ["needs_rework"], kind: "loop", to: SEED.gateCoder, maxRounds: 2 },
      { on: ["needs_rework"], kind: "loop", to: SEED.gateSibling, maxRounds: 2 },
      { on: ["clean"], kind: "resolve" },
    ],
  });
  yield* kickoff(SEED.gateCoder);
  yield* kickoff(SEED.gateSibling);
  // Siblings in one checkout: the lexer commits, then edits during the parser's held turn, so
  // the parser's turn diff holds the lexer's files and its whole-branch diff the lexer's lines.
  yield* message(
    SEED.gateSibling,
    "seed:lexer:write",
    "[seed-edit:src/lexer.ts] [seed-delete:src/legacy-lexer.ts] [seed-commit] Write the lexer.",
  );
  const parserHold = {
    started: yield* Deferred.make<void>(),
    release: yield* Deferred.make<void>(),
  };
  seedHolds.set(SEED.gateCoder, parserHold);
  yield* dispatch({
    type: "message.dispatch",
    commandId: CommandId.make("seed:parser:write"),
    threadId: SEED.gateCoder,
    messageId: MessageId.make("message:seed:parser:write"),
    text: "[seed-edit:src/parser.ts] [seed-commit] Write the parser.",
    attachments: [],
    createdBy: "agent",
    creationSource: "server",
    dispatchMode: { type: "queue_after_active" },
  });
  yield* Deferred.await(parserHold.started);
  yield* message(
    SEED.gateSibling,
    "seed:lexer:tests",
    "[seed-edit:src/lexer.test.ts] [seed-edit:src/tokens.ts] Add lexer tests.",
  );
  yield* Deferred.succeed(parserHold.release, undefined);
  seedHolds.delete(SEED.gateCoder);
  yield* settle(SEED.gateCoder);
  yield* message(
    SEED.gateCoder,
    "seed:parser:tests",
    // A busy sibling: more uncommitted edit-tool files than the lexer's, sorting ahead of them.
    "[seed-edit:src/parser.test.ts] [seed-edit:src/ast.ts] [seed-edit:src/ast.test.ts] [seed-edit:src/visitor.ts] Add parser tests.",
  );
  yield* submit(SEED.gateCoder, "done", "# Parser\n\nFirst cut: trims input.\n");
  yield* submit(SEED.gateSibling, "done", "# Lexer\n\nSplits on whitespace and punctuation.\n");
  yield* kickoff(SEED.gateReviewer);
  yield* submit(
    SEED.gateReviewer,
    "needs_rework",
    "# Parser and lexer review, round 1\n\n## Parser\n\n- must fix: lower-case before tokenising\n- must fix: reject empty input\n- nice: name the regex\n\n## Lexer\n\nClean.\n",
    { counts: { mustFix: 2, niceToHave: 1 }, rework: [SEED.gateCoder] },
  );
  // The re-drive planner sends the rework leg under its own id, exactly as the server would.
  yield* reDrive;
  yield* settle(SEED.gateCoder);
  // The human cut in on the rework: a human-started last turn is never synthesised quiescent
  // (null human grace), so the dispatcher never yields this mid-round coder on boot.
  yield* message(
    SEED.gateCoder,
    "seed:gate-coder:human",
    "Before the rework lands: keep the tokeniser's public signature unchanged.",
    undefined,
    true,
  );

  // quiescent child (synthesised report, awaiting_orchestrator) and its blocked dependent
  yield* spawn({
    threadId: SEED.quiescent,
    parent: SEED.root,
    title: "Survey checkpoint refs",
    role: "researcher",
    purpose: "Survey how checkpoint refs are named across providers.",
    spawnGeneration: "seed-wave-survey",
  });
  yield* kickoff(SEED.quiescent);
  yield* consultTurn(SEED.quiescent, [[SEED.coderDone, "Add config loader"]]); // an in-graph edge
  const quietRun = (yield* settle(SEED.quiescent)).at(-1)!;
  yield* dispatch({
    type: "thread.work.submit",
    commandId: CommandId.make(`server:loom:quiescent:${SEED.quiescent}:${quietRun.id}`),
    threadId: SEED.quiescent,
    createdAt: iso(),
    reportPath: writeFile(
      reportsDir,
      `${SEED.quiescent}.quiescent-${quietRun.id}.md`,
      "> **Synthesised report.** This thread ended its turn without calling `mcp__t3-code__workstream_submit`.\n> The control plane wrote this file from its last assistant message after 10m of silence\n> and yielded it to the parent. Nothing below was written as a hand-back.\n\nCheckpoint refs live under `refs/t3/checkpoints/<thread>/turn/<n>`.\n",
    ),
    outcome: "quiescent",
  });
  yield* spawn({
    threadId: SEED.blocked,
    parent: SEED.root,
    title: "Document checkpoint refs",
    role: "coder",
    purpose: "Write the checkpoint-ref doc from the survey.",
    blockedBy: [SEED.quiescent],
    spawnGeneration: "seed-wave-survey",
  });
  yield* spawn({
    threadId: SEED.unbriefed,
    parent: SEED.root,
    title: "Wire the loader into the CLI",
    role: "coder",
    purpose: "Spawned without a brief: the parent still owes one.",
    brief: false,
    // Deliberately deferred on the survey (brief-needed move 2): the web still shows it
    // brief-needed, and 3b's rail owes no notice while a dependency is open.
    blockedBy: [SEED.quiescent],
  });

  // cancelled subtree: a lead with its own grandchild, cancelled by cascade
  yield* spawn({
    threadId: SEED.cancelledLead,
    parent: SEED.root,
    title: "Abandoned experiment",
    role: "lead",
    purpose: "Try an alternative parser and delegate the benchmark.",
  });
  yield* kickoff(SEED.cancelledLead);
  yield* spawn({
    threadId: SEED.cancelledGrandchild,
    parent: SEED.cancelledLead,
    title: "Benchmark the alternative parser",
    role: "coder",
    purpose: "Benchmark the alternative parser against the current one.",
  });
  yield* kickoff(SEED.cancelledGrandchild);
  yield* dispatch({
    type: "thread.outcome.set",
    commandId: CommandId.make(`seed:cancel:${SEED.cancelledLead}`),
    threadId: SEED.cancelledLead,
    createdAt: iso(),
    outcome: "cancelled",
  });
  // a planner that handed its brief back held for the human's acceptance; the real attention
  // rail sends the root its held notice at the end, once everything else is delivered
  yield* spawn({
    threadId: SEED.heldPlanner,
    parent: SEED.root,
    title: "Config intent brief",
    role: "planner",
    purpose:
      "Write the intent brief for config reloading; the human approves it before coders start.",
  });
  yield* kickoff(SEED.heldPlanner);
  yield* submit(
    SEED.heldPlanner,
    "awaiting_acceptance",
    "<!-- response -->\nThe intent brief for config reloading is written and waits for the human's approval before any coder starts.\n<!-- /response -->\n\n# Config reloading: intent brief\n\nReload `paths.*` and `limits.*` on SIGHUP; the CLI flags stay fixed for the process.\n",
  );
  yield* reDrive;

  // a root owed a human decision, and a staged (held) mcp__t3-code__goal_continue root
  yield* createRoot(SEED.needsGuidanceRoot, "Plan the migration (needs guidance)");
  yield* message(
    SEED.needsGuidanceRoot,
    "seed:needs-guidance:human",
    "Plan the migration.",
    undefined,
    true,
  );
  yield* dispatch({
    type: "thread.attention.raise",
    commandId: CommandId.make(`seed:attention:${SEED.needsGuidanceRoot}`),
    threadId: SEED.needsGuidanceRoot,
    createdAt: iso(),
    reason: "needs_guidance",
  });
  // three roots that marked themselves finished, each leaving the human one step (Left for you):
  // one with its last reply unopened (opening it settles it), one settled, one archived
  yield* createRoot(SEED.finishedRoot, "Rename the config keys (finished, unopened)");
  yield* message(
    SEED.finishedRoot,
    "seed:finished:human",
    "Rename the config keys.",
    undefined,
    true,
  );
  yield* submit(SEED.finishedRoot, "done", "# Config keys\n\nRenamed and checked.\n", {
    humanSteps: [
      "On app1, run `sudo install -m 644 /srv/seed/ops/seed-worker.service /etc/systemd/system/ && sudo systemctl daemon-reload` so the worker reads the renamed keys.",
    ],
  });
  yield* createRoot(SEED.settledRoot, "Office heating times (finished, settled)");
  yield* message(
    SEED.settledRoot,
    "seed:settled:human",
    "Move the office heating to 6:30 and 18:00.",
    undefined,
    true,
  );
  yield* submit(SEED.settledRoot, "done", "# Heating times\n\nChanged in the configuration.\n", {
    humanSteps: [
      "In Home Assistant, open Developer tools and press **Reload automations**, so the office heating uses 6:30 and 18:00.",
    ],
  });
  yield* settle(SEED.settledRoot);
  yield* dispatch({
    type: "thread.settle",
    commandId: CommandId.make(`seed:settle:${SEED.settledRoot}`),
    threadId: SEED.settledRoot,
  });
  yield* createRoot(SEED.archivedRoot, "Garage hub offline (finished, archived)");
  yield* message(
    SEED.archivedRoot,
    "seed:archived:human",
    "Bring the garage hub back online.",
    undefined,
    true,
  );
  yield* submit(SEED.archivedRoot, "done", "# Garage hub\n\nReset; it waits to be paired.\n", {
    humanSteps: [
      "Hold the pairing button on the garage hub for 5 seconds; it then joins by itself.",
    ],
  });
  yield* settle(SEED.archivedRoot);
  yield* dispatch({
    type: "thread.archive",
    commandId: CommandId.make(`seed:archive:${SEED.archivedRoot}`),
    threadId: SEED.archivedRoot,
  });
  yield* dispatch({
    type: "thread.spawn",
    commandId: CommandId.make(`seed:spawn:${SEED.stagedRoot}`),
    threadId: SEED.stagedRoot,
    createdAt: iso(),
    createdBy: "agent",
    creationSource: "mcp",
    parentThreadId: null,
    projectId: SEED.projectId,
    title: "Fixture follow-through (staged)",
    modelSelection: MODEL_SELECTION,
    runtimeMode: "full-access",
    interactionMode: "default",
    branch: null,
    worktreePath: workspaceRoot,
    role: "orchestrator",
    purpose: "Continue the fixture work with a fresh context window.",
    goalId: SEED.goalId,
    held: true,
    continuesThreadId: SEED.root,
    kickoffBriefPath: writeFile(
      briefsDir,
      `${SEED.stagedRoot}.md`,
      `# Continue the workstream fixture\n\nContinue from [the orchestrator](t3-thread://v1/${SEED.root}); the gate is mid-round and the survey went quiet.\n`,
    ),
  });

  // control cards on the root (seam 6): one digest, one synthesised yield, every notice
  // Yields, digests and gate legs carry the wake notification production sends with them.
  const quiet = (yield* loomStore.getWorkstream(SEED.quiescent))!;
  const controlMessages = loomSeedControlMessages({
    quiescent: quiet.reportPath!,
    coderDone: NodePath.join(reportsDir, `${SEED.coderDone}.md`),
    gateReviewer: NodePath.join(reportsDir, `${SEED.gateReviewer}.md`),
  });
  for (const control of controlMessages) {
    const id =
      control.payload.kind === "yield"
        ? // 3b's yield id, so its rail finds this episode already delivered.
          `server:workstream-yield:${SEED.quiescent}:${quiet.lastOutcome!.eventId}`
        : `server:seed:control:${control.key}`;
    const { kind, notice, heading } = control.payload;
    yield* message(
      SEED.root,
      id,
      control.text,
      {
        origin: notice === "notify" ? "notify" : "control_notice",
        controlPayload: control.payload,
      },
      false,
      kind !== "notice" || notice === "gate-rework" || notice === "gate-reverify"
        ? wakeNotification(heading ?? control.key)
        : undefined,
    );
  }

  // inert on boot: nothing left for the re-drive pass, nothing in the outbox
  const last = yield* reDrive;
  if (last.accepted.length + last.deferred.length + last.dead.length > 0) {
    return yield* Effect.fail(
      new Error(`Final re-drive pass was not empty: ${JSON.stringify(last)}`),
    );
  }
  // The one notice owed: the held planner's, through the real dispatcher pass.
  yield* Effect.flatMap(WorkstreamDispatcher, (dispatcher) => dispatcher.runPass).pipe(
    Effect.provide(
      WorkstreamDispatcherLive.pipe(
        Layer.provide(ServerSettings.layerTest()),
        Layer.provide(
          Layer.mergeAll(
            // Isolated launches are not exercised here.
            Layer.mock(ThreadLaunchService.ThreadLaunchService)({}),
            Layer.mock(GitWorkflowService.GitWorkflowService)({}),
            Layer.mock(GitVcsDriver.GitVcsDriver)({}),
            Layer.mock(TerminalManager.TerminalManager)({}),
            Layer.mock(WorktreeSetupTracker.WorktreeSetupTracker)({}),
            Layer.mock(ProjectService.ProjectService)({}),
          ),
        ),
      ),
    ),
  );
  for (const threadId of Object.values(SEED).filter((id) => id.startsWith("seed-thread-"))) {
    yield* settle(threadId as ThreadId);
  }

  yield* Console.log(
    JSON.stringify(
      {
        ok: true,
        dbPath: config.dbPath,
        workspaceRoot,
        projectId: SEED.projectId,
        goalId: SEED.goalId,
        threads: LOOM_SEED.threads,
        controlMessageIds: controlMessages.map((control) => control.key),
      },
      null,
      2,
    ),
  );
});

/** The seed database for a seed config (migrated on open). */
export const seedDatabaseLayer = (config: ServerConfig.ServerConfig["Service"]) =>
  SqlitePersistenceLayerLive.pipe(
    Layer.provide(Layer.mergeAll(ServerConfig.layer(config), NodeServices.layer)),
    Layer.orDie,
  );

/**
 * The real V2 orchestrator (Loom arm included) over the seed database, with the
 * stub adapter; `runEffectWorker: false` is read-only (the verifier).
 */
export const seedRuntimeLayer = (
  config: ServerConfig.ServerConfig["Service"],
  database: ReturnType<typeof seedDatabaseLayer>,
  options: { readonly runEffectWorker: boolean },
) =>
  Layer.mergeAll(
    ProviderReplayHarness.layerWithRegistry(
      { name: "seed-workstream" },
      ProviderAdapterRegistry.layerSingle(seedAdapter),
      { databaseLayer: database, runEffectWorker: options.runEffectWorker },
    ),
    LoomStore.layer,
    CommandReceiptStore.layer,
  ).pipe(
    Layer.provideMerge(database),
    Layer.provideMerge(Layer.mergeAll(ServerConfig.layer(config), NodeServices.layer)),
  );

const main = Effect.gen(function* () {
  const config = yield* buildSeedConfig;
  // A fresh home only: the seed never lands in a database it did not create (a real one, or its own).
  if (NodeFS.existsSync(config.dbPath)) {
    return yield* Effect.fail(
      new Error(
        `${config.dbPath} already exists; the seed needs a fresh home (delete '${config.stateDir}' or pass another --home-dir).`,
      ),
    );
  }
  const workspaceRoot = NodePath.join(config.worktreesDir, "seed-workspace");
  const database = seedDatabaseLayer(config);

  // 1. The project, through upstream's project service.
  const projectLayer = RuntimeLayer.layerProjectService.pipe(
    Layer.provide(
      Layer.mergeAll(
        ServerSettings.layer.pipe(
          Layer.provide(Layer.merge(ServerSecretStore.layer, ManagedPolicy.layer)),
          Layer.provide(ServerConfig.layer(config)),
        ),
        Layer.mock(WorkspacePaths.WorkspacePaths)({
          normalizeWorkspaceRoot: (root) => Effect.succeed(root),
        }),
        Layer.mock(ProjectEnrichmentService.ProjectEnrichmentService)({
          getAvailable: () =>
            Effect.succeed({
              repositoryIdentity: null,
              faviconPath: null,
              repositoryIdentityResolved: false,
            }),
          request: () => Effect.void,
          invalidate: () => Effect.void,
        }),
        ServerConfig.layer(config),
      ),
    ),
    Layer.provideMerge(database),
  );
  yield* Effect.gen(function* () {
    const projects = yield* ProjectService.ProjectService;
    // The shared checkout lives under this home's worktreesDir: the foreign-home
    // guard reads provenance from it, and a git repo gates the Diff surface.
    NodeFS.rmSync(workspaceRoot, { recursive: true, force: true });
    NodeFS.mkdirSync(workspaceRoot, { recursive: true });
    runGit(workspaceRoot, ["init", "--initial-branch=main"]);
    runGit(workspaceRoot, ["config", "user.email", "seed@example.com"]);
    runGit(workspaceRoot, ["config", "user.name", "Seed"]);
    NodeFS.writeFileSync(NodePath.join(workspaceRoot, "README.md"), "# Seed Fixture Project\n");
    // The lexer deletes this on the branch: a change no line can be attributed to.
    NodeFS.mkdirSync(NodePath.join(workspaceRoot, "src"), { recursive: true });
    NodeFS.writeFileSync(NodePath.join(workspaceRoot, "src", "legacy-lexer.ts"), "export {};\n");
    runGit(workspaceRoot, ["add", "README.md", "src/legacy-lexer.ts"]);
    runGit(workspaceRoot, ["commit", "-m", "Initial"]);
    // A workstream's branch, so the whole-branch diff has commits to attribute.
    runGit(workspaceRoot, ["checkout", "-b", "seed/fixture"]);
    yield* projects.create({
      commandId: CommandId.make("seed:project"),
      projectId: SEED.projectId,
      title: "Seed Fixture Project",
      workspaceRoot,
      defaultModelSelection: MODEL_SELECTION,
    });
  }).pipe(Effect.provide(projectLayer));

  // 2. Threads, messages and the Loom graph through the real orchestrator and its effect worker.
  yield* seedProgram.pipe(
    Effect.provide(seedRuntimeLayer(config, database, { runEffectWorker: true })),
  );
}).pipe(
  Effect.provide(Layer.mergeAll(NodeServices.layer, NodeCrypto.layer)),
  Effect.provideService(References.MinimumLogLevel, "Error"),
);

if (import.meta.main) {
  NodeRuntime.runMain(main);
}
