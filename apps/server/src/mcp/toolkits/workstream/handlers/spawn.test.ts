/**
 * mcp__t3-code__workstream_spawn / mcp__t3-code__workstream_scaffold / mcp__t3-code__workstream_brief on V2's real
 * orchestrator: the sidecar row and subagent lineage, a row-less parent's
 * sidecar (DL-225), forkFrom's implied edge and inherited identity, the gate's
 * routes, scaffold's all-or-nothing references, and the brief file + path.
 */
import { assert, it } from "@effect/vitest";
import { ProjectId, ThreadId } from "@t3tools/contracts";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import { LoomStoreV2 } from "../../../../loom/projection/LoomStore.ts";
import { seedThread } from "../../../../loom/testkit/loomOrchestratorLayer.ts";
import * as Orchestrator from "../../../../orchestration-v2/Orchestrator.ts";
import * as GitWorkflowService from "../../../../git/GitWorkflowService.ts";
import { HandoffDuplicateJudge } from "../../../../loom/handoff/handoffDuplicates.ts";
import { LoomThreadConsult } from "../../../../loom/workstream/consult.ts";
import * as ThreadLaunchService from "../../../../orchestration-v2/ThreadLaunchService.ts";
import { callAs, HandlerTestLayer, makeHandlerTestLayer, spawnedId } from "./handlers.testkit.ts";

const spawnNode = (title: string, extra: Record<string, unknown> = {}) => ({
  role: "coder",
  title,
  purpose: `Deliver ${title}.`,
  ...extra,
});

it.layer(HandlerTestLayer)("workstream spawn, scaffold and brief", (it) => {
  it.effect("spawn: a gate loops rework to its target and waits on it", () =>
    Effect.gen(function* () {
      const store = yield* LoomStoreV2;
      const parent = ThreadId.make("gate-root");
      yield* seedThread({ threadId: parent });
      const coder = spawnedId((yield* callAs(parent, "workstream_spawn", spawnNode("Coder"))).text);
      const reviewer = spawnedId(
        (yield* callAs(
          parent,
          "workstream_spawn",
          spawnNode("Review", { role: "reviewer", gate: { rework: coder, maxRounds: 3 } }),
        )).text,
      );
      const row = (yield* store.getWorkstream(reviewer))!;
      assert.deepEqual(row.blockedBy, [coder]);
      assert.deepEqual(row.routes, [
        { on: ["needs_rework"], kind: "loop", to: coder, maxRounds: 3 },
        { on: ["clean", "fixed_inline"], kind: "resolve" },
      ]);
    }),
  );

  it.effect("scaffold: UUID-shaped keys and dangling references create nothing", () =>
    Effect.gen(function* () {
      const store = yield* LoomStoreV2;
      const parent = ThreadId.make("scaffold-refused-root");
      yield* seedThread({ threadId: parent });

      const uuid = yield* callAs(parent, "workstream_scaffold", {
        nodes: [{ key: "0b3c0f8e-1111-4222-8333-944455556666", ...spawnNode("A") }],
      });
      assert.isTrue(uuid.isError);
      assert.include(uuid.text, "UUID-shaped");

      const dangling = yield* callAs(parent, "workstream_scaffold", {
        nodes: [
          { key: "a", ...spawnNode("A") },
          { key: "b", ...spawnNode("B"), blockedBy: ["missing"] },
        ],
      });
      assert.isTrue(dangling.isError);
      assert.include(dangling.text, 'node "b"');
      assert.include(dangling.text, "Nothing was created.");

      // The arm's own refusal names nodes by key.
      const cycle = yield* callAs(parent, "workstream_scaffold", {
        nodes: [
          { key: "a", ...spawnNode("A"), blockedBy: ["b"] },
          { key: "b", ...spawnNode("B"), blockedBy: ["a"] },
        ],
      });
      assert.isTrue(cycle.isError);
      assert.match(
        cycle.text,
        /cycle \(node "[ab]" → node "[ab]" → node "[ab]"\)\. Nothing was created\.$/,
      );
      assert.lengthOf(yield* store.listChildren(parent), 0);
    }),
  );
});

const IsolationTestLayer = makeHandlerTestLayer(
  Layer.mergeAll(
    Layer.mock(ThreadLaunchService.ThreadLaunchService)({
      isNonGitProject: (projectId) => Effect.succeed(projectId === "project:plain-folder"),
    }),
    Layer.mock(HandoffDuplicateJudge)({}),
    Layer.mock(LoomThreadConsult)({}),
    Layer.mock(GitWorkflowService.GitWorkflowService)({}),
  ),
);

it.layer(IsolationTestLayer)("workstream spawn and scaffold with isolation", (it) => {
  it.effect(
    "records isolation on spawn and scaffold, and refuses what cannot share one checkout",
    () =>
      Effect.gen(function* () {
        const store = yield* LoomStoreV2;
        const parent = ThreadId.make("isolation-root");
        yield* seedThread({ threadId: parent });
        const spawn = (title: string, extra: Record<string, unknown> = {}) =>
          callAs(parent, "workstream_spawn", spawnNode(title, extra));

        const isolated = spawnedId((yield* spawn("Fix A", { isolation: "worktree" })).text);
        assert.equal((yield* store.getWorkstream(isolated))?.isolation, "worktree");
        assert.isNull(
          (yield* (yield* Orchestrator.OrchestratorV2).getThreadShell(isolated))!.worktreePath,
        );
        const shared = spawnedId((yield* spawn("Fix B")).text);
        assert.isNull((yield* store.getWorkstream(shared))?.isolation);

        const refusals = [
          yield* callAs(parent, "workstream_spawn", {
            title: "Fork",
            purpose: "Fork it.",
            forkFrom: isolated,
            isolation: "worktree",
          }),
          yield* spawn("Gate", {
            role: "reviewer",
            gate: { rework: isolated },
            isolation: "worktree",
          }),
          yield* spawn("Gate both", { role: "reviewer", gate: { rework: [isolated, shared] } }),
        ];
        assert.deepEqual(
          refusals.map((result) => result.isError),
          [true, true, true],
        );
        assert.include(refusals[0]!.text, "isolation cannot be combined with forkFrom");
        assert.include(refusals[1]!.text, "isolation and gate cannot be combined");
        assert.include(refusals[2]!.text, "names that child alone");

        // A gate on the isolated child alone is fine; it joins that checkout at launch.
        assert.isFalse(
          (yield* spawn("Gate A", { role: "reviewer", gate: { rework: isolated } })).isError,
        );

        const scaffolded = yield* callAs(parent, "workstream_scaffold", {
          nodes: [
            { key: "fix-c", ...spawnNode("Fix C"), isolation: "worktree" },
            {
              key: "review-cd",
              ...spawnNode("Review", { role: "reviewer" }),
              gate: { rework: ["fix-c", "fix-d"] },
            },
            { key: "fix-d", ...spawnNode("Fix D") },
          ],
        });
        assert.isTrue(scaffolded.isError);
        assert.include(scaffolded.text, 'node "review-cd"');

        const plain = ThreadId.make("isolation-plain-root");
        yield* seedThread({ threadId: plain, projectId: ProjectId.make("project:plain-folder") });
        const refused = yield* callAs(
          plain,
          "workstream_spawn",
          spawnNode("Fix E", { isolation: "worktree" }),
        );
        assert.isTrue(refused.isError);
        assert.include(refused.text, "needs a Git repository");
      }),
  );
});
