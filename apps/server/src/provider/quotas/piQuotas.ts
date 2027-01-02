/**
 * Account-usage fetchers derived from `@latentminds/pi-quotas@0.2.6` (MIT), as Effect `HttpClient`
 * calls and `Schema` decoders (lint forbids raw `fetch`/`Date`). Verified live: Anthropic
 * `utilization` and Codex `used_percent` are both 0-100 (clamped, not rescaled); Codex `reset_at`
 * is epoch seconds, Anthropic `resets_at` an ISO-8601 string.
 */
import * as DateTime from "effect/DateTime";

import type { AccountUsageWindow } from "../accountUsage.loom.ts";

import { scopedDisplayNameToModelIds } from "../exhaustionMapping.ts";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as HttpClient from "effect/http/HttpClient";
import * as HttpClientRequest from "effect/http/HttpClientRequest";
import * as HttpClientResponse from "effect/http/HttpClientResponse";

const REQUEST_TIMEOUT = "15 seconds";

// Rolling windows the pill models: 5-hour (primary) and 7-day (secondary).
const PRIMARY_WINDOW_MINS = 5 * 60;
const SECONDARY_WINDOW_MINS = 7 * 24 * 60;

/** Normalised per-provider usage the poller folds into a snapshot. */
export interface ProviderUsage {
  readonly windows: ReadonlyArray<AccountUsageWindow>;
  /** Codex's explicit account-wide exhaustion flag; absent when unreported. */
  readonly limitReached?: boolean;
}

const clampPercent = (value: number): number =>
  Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0;

/** Codex hands back epoch seconds (occasionally ms); Anthropic an ISO string. */
const epochToIso = (epoch: number | null | undefined): string | null => {
  if (epoch == null || !Number.isFinite(epoch) || epoch <= 0) return null;
  return DateTime.formatIso(DateTime.makeUnsafe(epoch > 1e11 ? epoch : epoch * 1000));
};

// ── Anthropic: GET /api/oauth/usage ─────────────────────────────────────────
const AnthropicWindow = Schema.Struct({
  utilization: Schema.Number,
  resets_at: Schema.optional(Schema.NullOr(Schema.String)),
});
const AnthropicLimit = Schema.Struct({
  kind: Schema.String,
  percent: Schema.Number,
  resets_at: Schema.optional(Schema.NullOr(Schema.String)),
  scope: Schema.optional(
    Schema.NullOr(
      Schema.Struct({
        model: Schema.optional(
          Schema.NullOr(
            Schema.Struct({
              display_name: Schema.optional(Schema.NullOr(Schema.String)),
            }),
          ),
        ),
      }),
    ),
  ),
});
const AnthropicUsageResponse = Schema.Struct({
  five_hour: Schema.optional(Schema.NullOr(AnthropicWindow)),
  seven_day: Schema.optional(Schema.NullOr(AnthropicWindow)),
  limits: Schema.optional(Schema.NullOr(Schema.Array(AnthropicLimit))),
});

const anthropicWindow = (
  source: typeof AnthropicWindow.Type | null | undefined,
  kind: AccountUsageWindow["kind"],
  windowDurationMins: number,
): AccountUsageWindow | null =>
  source
    ? {
        kind,
        usedPercent: clampPercent(source.utilization),
        resetsAt: source.resets_at ?? null,
        windowDurationMins,
      }
    : null;

/** The slugs a model-scoped window may limit, and the account they meter under. */
interface ModelScopeSource {
  readonly modelSlugs: ReadonlyArray<string>;
  readonly accountKey: string;
}

const anthropicLimitWindow = (
  limit: typeof AnthropicLimit.Type,
  scopeSource: ModelScopeSource,
): AccountUsageWindow | null => {
  const kind =
    limit.kind === "session"
      ? "primary"
      : limit.kind === "weekly_all" || limit.kind === "weekly_scoped"
        ? "secondary"
        : null;
  if (kind === null) return null;
  const displayName = limit.scope?.model?.display_name?.trim();
  if (limit.kind === "weekly_scoped" && !displayName) return null;
  return {
    kind,
    usedPercent: clampPercent(limit.percent),
    resetsAt: limit.resets_at ?? null,
    windowDurationMins: kind === "primary" ? PRIMARY_WINDOW_MINS : SECONDARY_WINDOW_MINS,
    ...(limit.kind === "weekly_scoped" && displayName
      ? {
          scope: {
            displayName,
            modelIds: scopedDisplayNameToModelIds({ displayName, ...scopeSource }),
          },
        }
      : {}),
  };
};

export const fetchAnthropicUsage = Effect.fn("quotas.anthropic")(function* (
  httpClient: HttpClient.HttpClient,
  token: string,
  scopeSource: ModelScopeSource,
) {
  const data = yield* HttpClientRequest.get("https://api.anthropic.com/api/oauth/usage").pipe(
    HttpClientRequest.setHeaders({
      Authorization: `Bearer ${token}`,
      "anthropic-beta": "oauth-2025-04-20",
      Accept: "application/json",
    }),
    httpClient.execute,
    Effect.flatMap(HttpClientResponse.schemaBodyJson(AnthropicUsageResponse)),
    Effect.timeout(REQUEST_TIMEOUT),
  );
  return {
    windows:
      data.limits !== undefined && data.limits !== null
        ? data.limits
            .map((limit) => anthropicLimitWindow(limit, scopeSource))
            .filter((window): window is AccountUsageWindow => window !== null)
        : [
            anthropicWindow(data.five_hour, "primary", PRIMARY_WINDOW_MINS),
            anthropicWindow(data.seven_day, "secondary", SECONDARY_WINDOW_MINS),
          ].filter((window): window is AccountUsageWindow => window !== null),
  } satisfies ProviderUsage;
});

// ── Codex: GET chatgpt.com/backend-api/wham/usage ───────────────────────────
const CodexWindow = Schema.Struct({
  used_percent: Schema.Number,
  limit_window_seconds: Schema.optional(Schema.NullOr(Schema.Number)),
  reset_at: Schema.optional(Schema.NullOr(Schema.Number)),
});
// Only the fields the poller consumes are decoded: the endpoint has shipped
// other shapes for `rate_limit_reached_type` (a decode failure that cost us
// every Codex reading), and nothing reads it.
const CodexRateLimit = Schema.Struct({
  limit_reached: Schema.optional(Schema.NullOr(Schema.Boolean)),
  primary_window: Schema.optional(Schema.NullOr(CodexWindow)),
  secondary_window: Schema.optional(Schema.NullOr(CodexWindow)),
});
const CodexUsageResponse = Schema.Struct({
  rate_limit: Schema.optional(Schema.NullOr(CodexRateLimit)),
});

const codexWindow = (
  source: typeof CodexWindow.Type | null | undefined,
  slotKind: AccountUsageWindow["kind"],
  fallbackMins: number,
): AccountUsageWindow | null => {
  if (!source) return null;
  const windowDurationMins = source.limit_window_seconds
    ? Math.round(source.limit_window_seconds / 60)
    : fallbackMins;
  // Weekly-limited plans report the 7-day window IN `primary_window`, so classify by the window's
  // own duration when given: a 7-day window posing as the 5-hour meter poisons every consumer.
  const kind = source.limit_window_seconds
    ? source.limit_window_seconds > 24 * 60 * 60
      ? "secondary"
      : "primary"
    : slotKind;
  return {
    kind,
    usedPercent: clampPercent(source.used_percent),
    resetsAt: epochToIso(source.reset_at),
    windowDurationMins,
  };
};

export const fetchCodexUsage = Effect.fn("quotas.codex")(function* (
  httpClient: HttpClient.HttpClient,
  token: string,
  accountId: string,
) {
  const data = yield* HttpClientRequest.get("https://chatgpt.com/backend-api/wham/usage").pipe(
    HttpClientRequest.setHeaders({
      Authorization: `Bearer ${token}`,
      "ChatGPT-Account-Id": accountId,
      Accept: "application/json",
      Origin: "https://chatgpt.com",
      Referer: "https://chatgpt.com/",
      "User-Agent": "Mozilla/5.0",
    }),
    httpClient.execute,
    Effect.flatMap(HttpClientResponse.schemaBodyJson(CodexUsageResponse)),
    Effect.timeout(REQUEST_TIMEOUT),
  );
  const rateLimit = data.rate_limit ?? undefined;
  return {
    windows: [
      codexWindow(rateLimit?.primary_window, "primary", PRIMARY_WINDOW_MINS),
      codexWindow(rateLimit?.secondary_window, "secondary", SECONDARY_WINDOW_MINS),
    ].filter((window): window is AccountUsageWindow => window !== null),
    ...(rateLimit?.limit_reached === true ? { limitReached: true } : {}),
  } satisfies ProviderUsage;
});
