/**
 * The withhold (P3-6): a credential carrying what `prepareMcpSession` issues a
 * Loom thread — `workstream` + `pull-requests` (pinned in
 * `ProviderSessionManager.test.ts`) — is denied upstream's orchestration tools
 * and served the PR toolkit and Loom's own.
 */
import { expect, it } from "@effect/vitest";
import {
  ProjectId,
  ProviderInstanceId,
  RunId,
  type OrchestrationV2ServerCommand,
} from "@t3tools/contracts";
import * as Effect from "effect/Effect";

import { v2PullRequestThread } from "../../../orchestration-v2/testkit/pullRequestFixtures.ts";
import { LOOM_TEST_THREAD, mcpTestLayer, serveMcp } from "./mcpHttp.testkit.ts";

const PROJECT_ID = ProjectId.make("project-loom");

const thread = v2PullRequestThread({
  id: LOOM_TEST_THREAD,
  projectId: PROJECT_ID,
  title: "Shipper",
  modelSelection: { instanceId: ProviderInstanceId.make("pi"), model: "fable" },
  runtimeMode: "full-access",
  interactionMode: "default",
  branch: null,
  worktreePath: null,
  pullRequests: [],
  latestUserMessageAt: null,
  createdAt: "2026-10-01T00:00:00.000Z",
  updatedAt: "2026-10-01T00:00:00.000Z",
  archivedAt: null,
  settledOverride: null,
  settledAt: null,
});

it.effect(
  "a Loom credential is denied delegate_task, t3_thread_send, t3_background_wait and t3_environment_link, and links a PR",
  () =>
    Effect.gen(function* () {
      const dispatched: Array<OrchestrationV2ServerCommand> = [];
      const project = {
        id: PROJECT_ID,
        title: "Loom",
        workspaceRoot: "/workspace/loom",
        defaultModelSelection: null,
        scripts: [],
        repositoryIdentity: null,
        createdAt: "2026-10-01T00:00:00.000Z",
        updatedAt: "2026-10-01T00:00:00.000Z",
      };
      const mcp = yield* serveMcp(
        {
          orchestrator: {
            getThreadShell: (id) => Effect.succeed(id === LOOM_TEST_THREAD ? thread : null),
            dispatch: (command) =>
              Effect.sync(() => {
                dispatched.push(command);
                return { sequence: 1, storedEvents: [] };
              }),
          },
          // Upstream's tool access admits only a caller that owns a live run, before any handler.
          threadManagement: {
            getThreadShell: (id) =>
              Effect.succeed(
                id === LOOM_TEST_THREAD ? { ...thread, activeRunId: RunId.make("run-live") } : null,
              ),
          },
          loomStore: { getWorkstream: () => Effect.succeed(null) },
          // Linking tools are hidden while the beta is off; on, the credential still refuses them.
          settings: { linkedEnvironmentsEnabled: true },
          projects: {
            getShell: () => Effect.succeedSome(project),
            // Upstream's link path locates the PR's repository among every project.
            listShells: () => Effect.succeed([project]),
          },
          // Upstream's link path reads the thread's project through the PR service.
          pullRequests: { addressedProject: () => Effect.succeed(project) },
        },
        { threadId: LOOM_TEST_THREAD, capabilities: ["workstream", "pull-requests"] },
      );

      for (const [name, args] of [
        ["delegate_task", { task: "do it" }],
        ["t3_thread_send", { threadId: "other", message: "hi" }],
        ["t3_environment_link", { hint: "the other machine" }],
      ] as const) {
        const denied = yield* mcp.callTool(name, args);
        expect(denied.content.map((block) => block.text).join("\n"), name).toContain(
          "capability_denied",
        );
      }
      // Upstream now hides t3_background_wait from a credential without the background-wait grant.
      expect((yield* mcp.listTools).map((tool) => tool.name)).not.toContain("t3_background_wait");
      const worktree = yield* mcp.callTool("t3_worktree_status", {});
      expect(worktree.isError, "t3_worktree_status").toBe(true);

      const linked = yield* mcp.callTool("link_pull_request", {
        url: "https://github.com/QuinRiva/loom/pull/42",
      });
      expect(linked.isError ?? false).toBe(false);
      expect(dispatched).toMatchObject([
        { type: "thread.pull-request.link", threadId: LOOM_TEST_THREAD, number: 42 },
      ]);

      // Loom's own tools are served: the submit reaches its handler (no sidecar row here).
      const loom = yield* mcp.callTool("workstream_submit", {
        markdown: "<!-- response -->\nreport\n<!-- /response -->",
      });
      expect(loom.content).toEqual([
        {
          type: "text",
          text: `Thread ${LOOM_TEST_THREAD} is not a workstream thread; there is nothing to submit to.`,
        },
      ]);
    }).pipe(Effect.scoped, Effect.provide(mcpTestLayer)),
);
