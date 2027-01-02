import type { ThreadId } from "@t3tools/contracts/baseSchemas";
import { McpAppRequestError } from "@t3tools/contracts/mcpApps";
import type { OrchestrationV2ProviderThread } from "@t3tools/contracts/orchestrationV2";
import { ProviderDriverKind } from "@t3tools/contracts/providerInstance";
import type * as ProviderAdapter from "@t3tools/provider-core/server/ProviderAdapter";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";

import type * as ProviderSessionManager from "../orchestration-v2/ProviderSessionManager.ts";
import type * as RuntimePolicy from "../orchestration-v2/RuntimePolicy.ts";
import type * as ThreadManagementService from "../orchestration-v2/ThreadManagementService.ts";

const PI_DRIVER = ProviderDriverKind.make("pi");
export const MCP_APP_WAKE_IDLE_MS = 5 * 60_000;

/**
 * A stopped Pi thread's panel reopens its session quietly: no run, no message, no model request,
 * released after MCP_APP_WAKE_IDLE_MS idle unless a turn starts. Other providers report it stopped.
 */
export const makeMcpAppWake = (deps: {
  readonly providerSessions: ProviderSessionManager.ProviderSessionManagerV2Shape;
  readonly threadManagement: ThreadManagementService.ThreadManagementService["Service"];
  readonly runtimePolicy: RuntimePolicy.RuntimePolicyV2Shape;
}) => ({
  runtimeFor: Effect.fn("McpAppWake.runtimeFor")(function* (input: {
    readonly threadId: ThreadId;
    readonly providerThread: OrchestrationV2ProviderThread;
  }) {
    const { threadId, providerThread } = input;
    const providerSessionId = providerThread.providerSessionId;
    if (providerSessionId === null) return undefined;
    const failed = (cause: unknown) =>
      new McpAppRequestError({ threadId, reason: "request-failed", cause });
    const live = Option.getOrUndefined(
      yield* deps.providerSessions.get(providerSessionId).pipe(Effect.mapError(failed)),
    );
    if (live !== undefined || providerThread.driver !== PI_DRIVER) return live;
    const { thread, providerSessions } = yield* deps.threadManagement
      .getThreadRecords(threadId, ["providerSessions"])
      .pipe(Effect.mapError(failed));
    // The thread moved to another instance: its next turn opens that one, not this stale session.
    if (thread.modelSelection.instanceId !== providerThread.providerInstanceId) return undefined;
    const resumeFromSession = providerSessions.find((session) => session.id === providerSessionId);
    const runtime: ProviderAdapter.ProviderAdapterSessionRuntime = yield* deps.runtimePolicy
      .resolve({ thread, modelSelection: thread.modelSelection })
      .pipe(
        Effect.flatMap((runtimePolicy) =>
          deps.providerSessions.open({
            threadId,
            providerSessionId,
            modelSelection: thread.modelSelection,
            runtimePolicy,
            mcpAppWakeIdleMs: MCP_APP_WAKE_IDLE_MS,
            ...(resumeFromSession === undefined ? {} : { resumeFromSession }),
            ...(providerThread.nativeThreadRef?.nativeId == null
              ? {}
              : { initialNativeThreadId: providerThread.nativeThreadRef.nativeId }),
            ...(providerThread.nativeMetadata?.itemIdentityVersion === undefined
              ? {}
              : {
                  initialProviderItemIdentityVersion:
                    providerThread.nativeMetadata.itemIdentityVersion,
                }),
          }),
        ),
        Effect.scoped,
        Effect.mapError(failed),
      );
    yield* Effect.logInfo("mcp-apps.session-woken", { threadId, providerSessionId });
    return runtime;
  }),
});
