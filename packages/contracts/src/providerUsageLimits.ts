import * as Schema from "effect/Schema";

import {
  ForwardCompatibleArray,
  IsoDateTime,
  NonNegativeInt,
  TrimmedNonEmptyString,
} from "./baseSchemas.ts";
import { ProviderDriverKind, ProviderInstanceId } from "./providerInstance.ts";
import { UsageLimitSourceId } from "./usageLimitSourceId.ts";

/** Stable per-provider ids let sparse updates merge with full probes. */
export const ServerProviderUsageWindow = Schema.Struct({
  id: TrimmedNonEmptyString,
  kind: Schema.Literals(["session", "weekly", "monthly", "other"]),
  label: TrimmedNonEmptyString,
  /** When present, this limit applies only to these provider model IDs. */
  modelIds: Schema.optional(Schema.Array(TrimmedNonEmptyString)),
  providerIds: Schema.optional(Schema.Array(TrimmedNonEmptyString)),
  usedPercent: Schema.Number.check(Schema.isBetween({ minimum: 0, maximum: 100 })),
  resetsAt: Schema.optional(IsoDateTime),
  /** The account keeps working past this limit, at extra cost. */
  overageAllowed: Schema.optional(Schema.Boolean),
  windowDurationMins: Schema.optional(NonNegativeInt),
});
export type ServerProviderUsageWindow = typeof ServerProviderUsageWindow.Type;

/** One kind of banked reset, such as Claude's weekly reset or its Fable-only reset. */
export const ServerProviderResetCreditOption = Schema.Struct({
  creditId: TrimmedNonEmptyString,
  label: TrimmedNonEmptyString,
  description: TrimmedNonEmptyString,
  availableCount: NonNegativeInt,
  expiresAt: Schema.optional(IsoDateTime),
});
export type ServerProviderResetCreditOption = typeof ServerProviderResetCreditOption.Type;

export const ServerProviderResetCredits = Schema.Struct({
  availableCount: NonNegativeInt,
  nextExpiresAt: Schema.optional(IsoDateTime),
  /** Pins hub redemption to the displayed credit, including retries from another client. */
  nextCreditId: Schema.optional(TrimmedNonEmptyString),
  /** Present when resets differ in what they refill; redeem one by its `creditId`. */
  options: Schema.optional(ForwardCompatibleArray(ServerProviderResetCreditOption)),
});
export type ServerProviderResetCredits = typeof ServerProviderResetCredits.Type;

/** Clear bars for unavailable accounts; retain last good bars after a failed probe. */
export const ServerProviderUsageLimits = Schema.Struct({
  checkedAt: IsoDateTime,
  windows: ForwardCompatibleArray(ServerProviderUsageWindow),
  /** A $0 monthly spend cap has no percentage, so it cannot be a window. */
  zeroSpendCap: Schema.optional(Schema.Boolean),
  credentialFingerprint: Schema.optional(TrimmedNonEmptyString),
  resetCredits: Schema.optional(ServerProviderResetCredits),
  externalUsage: Schema.optional(
    Schema.Struct({
      label: TrimmedNonEmptyString,
      url: TrimmedNonEmptyString,
    }),
  ),
  /** Limits need T3 to read the provider's sign-in, and the user has not allowed usage access. */
  needsUsageAccess: Schema.optional(Schema.Literal(true)),
  /** Set with `needsUsageAccess` when the user turned usage access off instead of not answering. */
  usageAccessDenied: Schema.optional(Schema.Literal(true)),
  unavailable: Schema.optional(
    Schema.Struct({
      reason: Schema.Literals(["unsupported", "probeFailed"]),
      message: Schema.optional(TrimmedNonEmptyString),
    }),
  ),
});
export type ServerProviderUsageLimits = typeof ServerProviderUsageLimits.Type;

/** Partial updates merge windows by id; omitted windows remain unchanged. */
export const ProviderUsageLimitsUpdate = Schema.Struct({
  windows: Schema.Array(ServerProviderUsageWindow),
});
export type ProviderUsageLimitsUpdate = typeof ProviderUsageLimitsUpdate.Type;

// loom: hub login health (`apps/server/src/usage/cliproxyLogin.loom.ts`).
/**
 * Pre-emptive re-login schedule for one hub account (server-local calendar): `later`, then `due`
 * from `leadWeekdays` weekdays before `dueBy`, then `overdue`. No `mayExpireAt`: no login on
 * record, due now. `early`: `dueBy` pulled forward to spread the pool's expiries. `kind: "token"`:
 * a `claude setup-token` token, re-minted rather than logged in.
 */
export const UsageLimitSourceRelogin = Schema.Struct({
  phase: Schema.Literals(["later", "due", "overdue"]),
  kind: Schema.Literals(["login", "token"]),
  loggedInAt: Schema.optional(IsoDateTime),
  mayExpireAt: Schema.optional(IsoDateTime),
  /** A calendar day, `2026-10-30`. */
  dueBy: TrimmedNonEmptyString,
  early: Schema.Boolean,
  leadWeekdays: NonNegativeInt,
});
export type UsageLimitSourceRelogin = typeof UsageLimitSourceRelogin.Type;

/**
 * Whether the source can still sign in to an account. `refreshFailing` warns that hub refreshes
 * fail while the access token works until `expiresAt`; `dead` means requests fail until re-login
 * (`expiresAt` then says when it stopped, if known). `reason` is the hub's own status text.
 */
export const UsageLimitSourceLogin = Schema.Struct({
  status: Schema.Literals(["healthy", "refreshFailing", "dead"]),
  expiresAt: Schema.optional(IsoDateTime),
  reason: Schema.optional(TrimmedNonEmptyString),
  relogin: Schema.optional(UsageLimitSourceRelogin),
});
export type UsageLimitSourceLogin = typeof UsageLimitSourceLogin.Type;

/**
 * `usageLimitSource.login.start`: a sign-in URL minted on the hub. The URL is
 * account-agnostic; whoever signs in is the account that gets logged in.
 */
export const UsageLimitSourceLoginStartInput = Schema.Struct({ sourceId: UsageLimitSourceId });
export type UsageLimitSourceLoginStartInput = typeof UsageLimitSourceLoginStartInput.Type;
export const UsageLimitSourceLoginStartResult = Schema.Struct({
  url: TrimmedNonEmptyString,
  state: TrimmedNonEmptyString,
  expiresAt: IsoDateTime,
});
export type UsageLimitSourceLoginStartResult = typeof UsageLimitSourceLoginStartResult.Type;

/**
 * `usageLimitSource.login.finish`: what claude.ai showed after sign-in — the
 * `code#state` text or the whole address-bar URL. `loggedIn` is the account
 * whose login the hub saved, when Loom could tell which one it was.
 */
export const UsageLimitSourceLoginFinishInput = Schema.Struct({
  sourceId: UsageLimitSourceId,
  state: TrimmedNonEmptyString,
  pasted: TrimmedNonEmptyString.check(Schema.isMaxLength(4096)),
});
export type UsageLimitSourceLoginFinishInput = typeof UsageLimitSourceLoginFinishInput.Type;
export const UsageLimitSourceLoginFinishResult = Schema.Struct({
  loggedIn: Schema.NullOr(TrimmedNonEmptyString),
});
export type UsageLimitSourceLoginFinishResult = typeof UsageLimitSourceLoginFinishResult.Type;

export const UsageLimitSourceAccount = Schema.Struct({
  id: TrimmedNonEmptyString,
  driver: ProviderDriverKind,
  email: Schema.optional(TrimmedNonEmptyString),
  plan: Schema.optional(TrimmedNonEmptyString),
  workspaceId: Schema.optional(TrimmedNonEmptyString),
  /** The models the hub routes to this account. */
  models: Schema.optional(Schema.Array(TrimmedNonEmptyString)),
  usageLimits: ServerProviderUsageLimits,
  // loom: absent when the source says nothing about the account's login.
  login: Schema.optional(UsageLimitSourceLogin),
});
export type UsageLimitSourceAccount = typeof UsageLimitSourceAccount.Type;

export const HttpQuotaAccount = Schema.Struct({
  id: TrimmedNonEmptyString,
  label: TrimmedNonEmptyString,
  providerInstanceId: Schema.optional(ProviderInstanceId),
  windows: Schema.Array(
    Schema.Struct({
      id: ServerProviderUsageWindow.fields.id,
      kind: ServerProviderUsageWindow.fields.kind,
      label: ServerProviderUsageWindow.fields.label,
      usedPercent: ServerProviderUsageWindow.fields.usedPercent,
      resetsAt: ServerProviderUsageWindow.fields.resetsAt,
    }),
  ),
});

export const HttpQuotaResponse = Schema.Struct({
  version: Schema.Literal(1),
  accounts: Schema.Array(HttpQuotaAccount),
});

// loom: beside `error`, and in place of an account whose own read failed, the
// accounts' last good readings carry forward (with their old `checkedAt`) for a
// bounded time; the account list is empty only once none is left.
export const UsageLimitSourceSnapshot = Schema.Struct({
  id: UsageLimitSourceId,
  kind: Schema.Literals(["cliproxy", "http"]),
  label: TrimmedNonEmptyString,
  /** Origin of the hub, which also serves the agents sent through it. */
  origin: Schema.optional(TrimmedNonEmptyString),
  /** Origin and base path of the hub, which tell apart hubs served from one origin. */
  endpoint: Schema.optional(TrimmedNonEmptyString),
  checkedAt: IsoDateTime,
  accounts: ForwardCompatibleArray(UsageLimitSourceAccount),
  quotaAccounts: Schema.optional(ForwardCompatibleArray(HttpQuotaAccount)),
  /** Hub provider names of enabled accounts that T3 Code cannot read. */
  unreadProviders: Schema.optional(Schema.Array(TrimmedNonEmptyString)),
  error: Schema.optional(TrimmedNonEmptyString),
});
export type UsageLimitSourceSnapshot = typeof UsageLimitSourceSnapshot.Type;

export const UsageLimitSourceSnapshots = ForwardCompatibleArray(UsageLimitSourceSnapshot);
export type UsageLimitSourceSnapshots = typeof UsageLimitSourceSnapshots.Type;

export const UsageLimitSourceConsumeResetCreditInput = Schema.Struct({
  sourceId: UsageLimitSourceId,
  accountId: TrimmedNonEmptyString,
  creditId: TrimmedNonEmptyString,
});
export type UsageLimitSourceConsumeResetCreditInput =
  typeof UsageLimitSourceConsumeResetCreditInput.Type;

export const ProviderConsumeResetCreditInput = Schema.Union([
  Schema.Struct({
    instanceId: ProviderInstanceId,
    creditId: Schema.optional(TrimmedNonEmptyString),
  }),
  UsageLimitSourceConsumeResetCreditInput,
]);
export type ProviderConsumeResetCreditInput = typeof ProviderConsumeResetCreditInput.Type;

export class UsageLimitSourceError extends Schema.TaggedError<UsageLimitSourceError>()(
  "UsageLimitSourceError",
  { detail: Schema.String },
) {
  override get message(): string {
    return this.detail;
  }
}

export const ProviderConsumeResetCreditOutcome = Schema.Literals([
  "reset",
  "nothingToReset",
  "noCredit",
  "alreadyRedeemed",
]);
export type ProviderConsumeResetCreditOutcome = typeof ProviderConsumeResetCreditOutcome.Type;

export const ProviderConsumeResetCreditResult = Schema.Struct({
  outcome: ProviderConsumeResetCreditOutcome,
  warning: Schema.optional(TrimmedNonEmptyString),
});
export type ProviderConsumeResetCreditResult = typeof ProviderConsumeResetCreditResult.Type;

export const UsageLimitsReport = Schema.Struct({
  createdAt: IsoDateTime,
  accounts: Schema.Array(
    Schema.Struct({
      id: TrimmedNonEmptyString,
      driver: ProviderDriverKind,
      label: TrimmedNonEmptyString,
      plan: Schema.optional(TrimmedNonEmptyString),
      email: Schema.optional(TrimmedNonEmptyString),
      sourceLabel: Schema.optional(TrimmedNonEmptyString),
      instanceId: Schema.optional(ProviderInstanceId),
      resetCreditInput: Schema.optional(ProviderConsumeResetCreditInput),
      displayName: Schema.optional(Schema.String),
      accentColor: Schema.optional(Schema.String),
      limits: ServerProviderUsageLimits,
    }),
  ),
  notices: Schema.Array(Schema.String),
});
export type UsageLimitsReport = typeof UsageLimitsReport.Type;
