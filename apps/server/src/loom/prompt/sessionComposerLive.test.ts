// oxlint-disable effecttsgo/node-builtin-import -- fixture role files on disk.
/**
 * The real composer over the real orchestrator and Loom store: byte-stable output, write-once launch
 * identity, first-launch fork replay and its drafter exceptions, the child readership clause, cache
 * retention, the extension path and the relocation clause.
 */
import { layerDigest } from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import { CommandId, ProjectId, ThreadId } from "@t3tools/contracts";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";

import * as ServerConfig from "../../config.ts";
import * as ProjectionStore from "../../orchestration-v2/ProjectionStore.ts";
import * as ProjectStore from "../../orchestration-v2/ProjectStore.ts";
import * as ProjectService from "../../project/ProjectService.ts";
import { LoomExtensionPathLive } from "../../provider/Drivers/Pi/loomExtension.ts";
import * as ServerSettings from "../../serverSettings.ts";
import { loomPaths } from "../loomPaths.ts";
import {
  dispatch,
  LoomOrchestratorTestLayer,
  testModelSelection,
} from "../testkit/loomOrchestratorLayer.ts";
import { SCHEDULING } from "../../mcp/toolkits/workstream/families.ts";
import { agentGitEnv } from "../workstream/agentGitIdentity.ts";
import type { LoomSessionComposerShape } from "./sessionComposer.ts";
import { loomHiddenToolsEnv, makeLoomSessionComposer } from "./sessionComposerLive.ts";

const decodeSidecar = Schema.decodeEffect(
  Schema.fromJsonString(Schema.Record(Schema.String, Schema.Unknown)),
);

const composerDeps = (rootCacheLongShare: number) =>
  Layer.mergeAll(ProjectionStore.layer, ProjectStore.layer, LoomExtensionPathLive).pipe(
    Layer.provideMerge(ServerConfig.layerTest(process.cwd(), { prefix: "t3-loom-composer-" })),
    Layer.provideMerge(ServerSettings.layerTest({ rootCacheLongShare })),
    Layer.provideMerge(NodeServices.layer),
    Layer.provide(layerDigest),
  );

/** A fresh composer with its own state dir; `body` gets the launch-identity dir too. */
const withComposer = <A, E, R>(
  rootCacheLongShare: number,
  body: (
    composer: LoomSessionComposerShape,
    identityDir: string,
    stateDir: string,
  ) => Effect.Effect<A, E, R>,
) =>
  Effect.gen(function* () {
    const composer = yield* makeLoomSessionComposer;
    const config = yield* ServerConfig.ServerConfig;
    return yield* body(composer, loomPaths(config).workstreamLaunchIdentityDir, config.stateDir);
  }).pipe(Effect.provide(composerDeps(rootCacheLongShare)));

/** A 1-hour root's launch env: its identity's arm, its git identity, the hidden tools and pi's idle-warming horizon. */
const longRootEnv = (threadId: ThreadId) => ({
  PI_CACHE_RETENTION: "long",
  ...agentGitEnv(threadId),
  ...loomHiddenToolsEnv(SCHEDULING), // the orchestrator's only withheld family
  PI_CACHE_WARMING_IDLE_MAX_MS: "5400000",
});

/** A root on a real checkout (so `.t3code/roles/` can be written under it). */
const seedRoot = (name: string, worktreePath: string, role?: string) =>
  Effect.gen(function* () {
    const projectId = ProjectId.make(`project:composer-${name}`);
    const threadId = ThreadId.make(`thread:composer-${name}`);
    yield* (yield* ProjectService.ProjectService).create({
      commandId: CommandId.make(`command:seed-project:${projectId}`),
      projectId,
      title: "Composer project",
      workspaceRoot: worktreePath,
    });
    yield* dispatch({
      type: "thread.create",
      createdBy: "user",
      creationSource: "web",
      commandId: CommandId.make(`command:seed-thread:${threadId}`),
      threadId,
      projectId,
      title: `Root ${name}`,
      modelSelection: testModelSelection,
      runtimeMode: "full-access",
      interactionMode: "default",
      branch: null,
      worktreePath,
      ...(role === undefined ? {} : { role }),
    });
    return { projectId, threadId };
  });

const identityFile = (dir: string, threadId: ThreadId) =>
  NodePath.join(dir, `${threadId.replace(/[^A-Za-z0-9._-]/g, "_")}.json`);

const tempCheckout = () => {
  const dir = NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "loom-composer-checkout-"));
  NodeFS.writeFileSync(NodePath.join(dir, ".git"), "");
  return dir;
};

const writeProjectRole = (checkout: string, role: string, body: string) => {
  NodeFS.mkdirSync(NodePath.join(checkout, ".t3code", "roles"), { recursive: true });
  NodeFS.writeFileSync(NodePath.join(checkout, ".t3code", "roles", `${role}.md`), body);
};

it.layer(LoomOrchestratorTestLayer)("LoomSessionComposer", (it) => {
  it.effect(
    "is byte-stable, and the identity is written once (a role edit does not reach a relaunch)",
    () =>
      withComposer(1, (composer, identityDir) =>
        Effect.gen(function* () {
          const checkout = tempCheckout();
          writeProjectRole(checkout, "orchestrator", "- PROJECT RULE ONE");
          const { threadId } = yield* seedRoot("stable", checkout);

          const first = yield* composer.compose(threadId);
          writeProjectRole(checkout, "orchestrator", "- PROJECT RULE TWO");
          const second = yield* composer.compose(threadId);

          assert.deepEqual(second, first);
          assert.include(first.appendSystemPrompt, "PROJECT RULE ONE");
          assert.notInclude(second.appendSystemPrompt, "PROJECT RULE TWO");
          const sidecar = yield* decodeSidecar(
            yield* (yield* FileSystem.FileSystem).readFileString(
              identityFile(identityDir, threadId),
            ),
          );
          assert.deepEqual(Object.keys(sidecar).sort(), [
            "appendSystemPrompt",
            "env",
            "extensions",
            "modelSelection",
            "skills",
            "tools",
          ]);
          assert.equal(sidecar.appendSystemPrompt, first.appendSystemPrompt);
          // The arm is identity; the keep-alive horizon and idle release are per-launch policy.
          assert.deepEqual(sidecar.env, { PI_CACHE_RETENTION: "long" });
          assert.deepEqual(first.env, longRootEnv(threadId));
          assert.equal(first.idleTimeoutMs, 2 * 60 * 60_000);
          assert.deepEqual(sidecar.modelSelection, testModelSelection);
          // The orchestrator's resident families are the launched profile.
          assert.include(sidecar.tools as Array<string>, "mcp__t3-code__workstream_spawn");
        }),
      ),
  );
});
