import * as Scheduler from "../scheduling/Scheduler.ts";

import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import { assert, it } from "@effect/vitest";
import { ProjectId, ScheduledTaskId, ThreadId } from "@t3tools/contracts/baseSchemas";
import type { LoomMessageFields } from "@t3tools/contracts/orchestrationV2.loom";
import { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";

import * as ThreadLaunchService from "../orchestration-v2/ThreadLaunchService.ts";
import * as ThreadManagementService from "../orchestration-v2/ThreadManagementService.ts";
import * as SecretRequests from "../secrets/SecretRequests.ts";
import * as ManagedProjectFolders from "../project/ManagedProjectFolders.ts";
import * as SqlitePersistence from "../persistence/Sqlite.ts";
import * as ScheduledTaskService from "./ScheduledTaskService.ts";
import * as ManagedPolicy from "../policy/ManagedPolicy.ts";

// The fire's author label names the thread whose agent wrote the prompt it sends.
it.effect("a fire carries the thread whose agent last wrote the task's prompt", () =>
  Effect.gen(function* () {
    const fired = yield* Ref.make<Array<{ via: string; loom?: LoomMessageFields }>>([]);
    const record = (via: string, loom: LoomMessageFields | undefined) =>
      Ref.update(fired, (all) => [...all, { via, ...(loom === undefined ? {} : { loom }) }]);
    const bound = ThreadId.make("thread:scheduled-run");
    const projectId = ProjectId.make("project:test");
    const layer = ScheduledTaskService.layer.pipe(
      Layer.provide(
        Layer.mergeAll(
          ManagedPolicy.layerTest(),
          Layer.mock(ThreadLaunchService.ThreadLaunchService)({
            launch: (input) =>
              record("launch", input.initialMessage?.loom).pipe(
                Effect.as({ threadId: bound, resumed: false } as never),
              ),
          }),
          Layer.mock(ThreadManagementService.ThreadManagementService)({
            getThreadShell: () =>
              Effect.succeed({ deletedAt: null, archivedAt: null, projectId } as never),
            sendToThread: (input) => record("send", input.loom).pipe(Effect.as({} as never)),
          }),
          Layer.mock(SecretRequests.SecretRequests)({}),
          Layer.mock(ManagedProjectFolders.ManagedProjectFolders)({
            namedProjectsRoot: "/projects",
            isScratchProject: () => Effect.succeed(false),
          }),
          NodeCrypto.layer,
          Layer.succeed(Scheduler.Scheduler, { register: () => Effect.void }),
        ),
      ),
    );
    yield* Effect.gen(function* () {
      const service = yield* ScheduledTaskService.ScheduledTaskService;
      const scheduler = ThreadId.make("thread:orchestrator");
      const editor = ThreadId.make("thread:other-agent");
      const input = {
        id: ScheduledTaskId.make("task:prompt-author"),
        title: "Backfill",
        prompt: "Check the backfill",
        enabled: true,
        schedule: { type: "interval", everyMs: 60_000 },
        projectId,
        threadMode: "continue",
        workspaceStrategy: { type: "root" },
        modelSelection: { instanceId: ProviderInstanceId.make("codex"), model: "gpt-5.4" },
        runtimeMode: "full-access",
        interactionMode: "default",
        createdBy: "agent",
        creationSource: "mcp",
      } as const;

      const created = yield* service.upsert({ ...input, promptAuthorThreadId: scheduler });
      assert.equal(created.task.promptAuthorThreadId, scheduler);
      yield* service.runNow({ id: input.id });
      // A save that leaves the prompt alone, such as a person renaming it, keeps its author.
      const renamed = yield* service.upsert({ ...input, title: "Nightly backfill" });
      assert.equal(renamed.task.promptAuthorThreadId, scheduler);
      // Another agent rewriting the prompt becomes its author.
      yield* service.upsert({
        ...input,
        prompt: "Re-run the backfill",
        promptAuthorThreadId: editor,
      });
      yield* service.runNow({ id: input.id });
      // A person rewriting it leaves no agent thread to name.
      const edited = yield* service.upsert({ ...input, prompt: "Skip the backfill" });
      assert.equal(edited.task.promptAuthorThreadId, undefined);
      yield* service.runNow({ id: input.id });

      assert.deepEqual(yield* Ref.get(fired), [
        { via: "launch", loom: { promptAuthorThreadId: scheduler } },
        { via: "send", loom: { promptAuthorThreadId: editor } },
        { via: "send" },
      ]);
    }).pipe(Effect.provide(layer));
  }).pipe(Effect.provide(SqlitePersistence.layerMemory)),
);
