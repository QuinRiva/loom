/**
 * Loom's seam into upstream's `PiAdapter`: hooks come from the `loom` option, else the
 * {@link LoomPiAdapterHooks} reference, so no layer requirement (absent, a passthrough default
 * keeps upstream's behaviour and logs a warning). Live hooks are `LoomPiAdapterHooksLive` in
 * `apps/server/src/loom/serverLayers.ts`; `PiAdapterV2.loom.test.ts` proves they reach the driver.
 */
import type { IsoDateTime, ThreadId } from "@t3tools/contracts/baseSchemas";
import type { OrchestrationV2ProviderFailure } from "@t3tools/contracts/orchestrationV2";
import type { LoomThreadCachePatch } from "@t3tools/contracts/orchestrationV2.loom";
import * as Context from "effect/Context";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";

import { makeProviderFailure } from "@t3tools/provider-core/server/failure";
import type { McpAppReference } from "@t3tools/shared/mcpApp";

import { piRecordField, type PiRpcRecord } from "./rpc.ts";

/** The classifier's verdict on one pi error text (`piQuotaClassifier.loom.ts` in apps/server). */
export interface ClassifiedPiFailure {
  readonly usageLimit: boolean;
  /** Absent when neither the text nor a telemetry mark names a reset; never guessed. */
  readonly resetAt?: IsoDateTime;
  /** The provider's own wait, when the text carries one. */
  readonly retryAfterMs?: number;
  /** The tripped window ("5-hour", "weekly") when `resetAt` came from a telemetry mark. */
  readonly windowLabel?: string;
}

/** The instance and model a failed turn ran on. */
export interface PiFailureSelection {
  readonly instanceId: string;
  readonly model: string;
}

export interface LoomPiAdapterHooksShape {
  /** Is this pi error text a usage limit, and when does it reset? `retriesExhausted`: pi's final
   * error after its auto-retries, not one attempt's. */
  readonly classifier: (
    errorText: string,
    selection: PiFailureSelection,
    retriesExhausted: boolean,
  ) => Effect.Effect<ClassifiedPiFailure>;
  /** Rewrite codex-shaped tool ids in a session file before an Anthropic-family resume. */
  readonly sanitiser: (sessionFilePath: string, modelSlug: string) => Effect.Effect<void>;
  /** Durable mirror of pi's undelivered steers (`loom/steering/pendingSteering`). */
  readonly steerStash: {
    readonly write: (
      threadId: ThreadId,
      runId: string | null,
      steering: ReadonlyArray<string>,
      /** pi's session file, where a steer pi delivers is recorded. */
      sessionFile: string | null,
    ) => Effect.Effect<void>;
    readonly read: (
      threadId: ThreadId,
    ) => Effect.Effect<{ readonly runId: string | null; readonly text: string } | null>;
    /** The run the stash was mirrored from, even once pi's session holds all its steers. */
    readonly mirroredRun: (threadId: ThreadId) => Effect.Effect<string | null>;
  };
  /** The model wrote part of a tool call (every pi `toolcall_*` delta): in-memory liveness only. */
  readonly toolCallWriting: (threadId: ThreadId) => Effect.Effect<void>;
  /** New facts about the thread's prompt cache (`LoomCacheBroadcast.update`). */
  readonly cache: (threadId: ThreadId, patch: LoomThreadCachePatch) => Effect.Effect<void>;
  /** Loom's shipped prompt templates (`/catchup`), passed to the slash-menu discovery pi so the
   * menu lists what every session receives from the composer. */
  readonly promptTemplates: ReadonlyArray<string>;
  /** Saves an MCP App's `ui://` page as a thread attachment (`McpAppSnapshot.ts`); none, no panel. */
  readonly snapshotMcpApp: (input: {
    readonly threadId: ThreadId;
    readonly server: string;
    readonly tool: string;
    readonly resourceUri: string;
    readonly contents: ReadonlyArray<unknown>;
  }) => Effect.Effect<McpAppReference | undefined>;
}

export const passthroughLoomPiAdapterHooks: LoomPiAdapterHooksShape = {
  classifier: () => Effect.succeed({ usageLimit: false }),
  sanitiser: () => Effect.void,
  steerStash: {
    write: () => Effect.void,
    read: () => Effect.succeed(null),
    mirroredRun: () => Effect.succeed(null),
  },
  toolCallWriting: () => Effect.void,
  cache: () => Effect.void,
  promptTemplates: [],
  snapshotMcpApp: () => Effect.undefined,
};

export class LoomPiAdapterHooks extends Context.Reference<LoomPiAdapterHooksShape>(
  "loom/provider/LoomPiAdapterHooks",
  { defaultValue: () => passthroughLoomPiAdapterHooks },
) {}

/** Upstream's failure, re-classed `usage_limit` (with any known `resetAt`) when the classifier says so. */
export const classifyLoomPiFailure = (
  hooks: LoomPiAdapterHooksShape,
  selection: PiFailureSelection,
  failure: OrchestrationV2ProviderFailure,
  retriesExhausted: boolean,
) =>
  hooks
    .classifier(failure.message, selection, retriesExhausted)
    .pipe(
      Effect.map(({ usageLimit, resetAt }) =>
        usageLimit
          ? makeProviderFailure({ ...failure, class: "usage_limit", resetAt: resetAt ?? null })
          : failure,
      ),
    );

/**
 * Reports a pi event that refreshed the prompt cache: an assistant request ending (any stop but
 * error/abort) with its dispatch (pi-ai's `timestamp`, the keep-alive anchor) and end (`timestamp +
 * durationMs`, else now), or an idle `cache_warm` ping (`entry_appended` with a `usage` entry).
 */
export const touchLoomPiCache = (
  hooks: LoomPiAdapterHooksShape,
  threadId: ThreadId,
  event: PiRpcRecord,
): Effect.Effect<void> => {
  const message = event["type"] === "message_end" ? event["message"] : undefined;
  const stopReason = piRecordField(message, "stopReason");
  if (
    piRecordField(message, "role") === "assistant" &&
    stopReason !== "error" &&
    stopReason !== "aborted"
  ) {
    const startedMs = piRecordField(message, "timestamp");
    const durationMs = piRecordField(message, "durationMs");
    return DateTime.now.pipe(
      Effect.flatMap((now) => {
        const nowMs = DateTime.toEpochMillis(now);
        const iso = (ms: number) => DateTime.formatIso(DateTime.makeUnsafe(ms));
        const stamped = typeof startedMs === "number";
        return hooks.cache(threadId, {
          requestStartedAt: iso(stamped ? startedMs : nowMs),
          requestEndedAt: iso(
            stamped && typeof durationMs === "number" ? startedMs + durationMs : nowMs,
          ),
        });
      }),
    );
  }
  const entry = event["type"] === "entry_appended" ? event["entry"] : undefined;
  const timestamp = piRecordField(entry, "timestamp");
  return piRecordField(entry, "type") === "usage" &&
    piRecordField(entry, "kind") === "cache_warm" &&
    typeof timestamp === "string"
    ? hooks.cache(threadId, { pingedAt: timestamp })
    : Effect.void;
};
