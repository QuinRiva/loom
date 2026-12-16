// pi driver slug namespace → subscription account key (the health registry's key
// space: providerInstanceId ?? providerName). `google-vertex-claude` is
// API-billed — no subscription window, so it never maps to an account key and
// never registers exhaustion in v1.
const PI_SLUG_NAMESPACE_TO_ACCOUNT_KEY: Record<string, string> = {
  anthropic: "claudeAgent",
  "openai-codex": "codex",
};

const namespaceOfModelSlug = (slug: string): string => {
  const slash = slug.indexOf("/");
  return slash === -1 ? slug : slug.slice(0, slash);
};

/** Subscription account key for a pi model slug, or null when API-billed. */
function accountKeyForModelSlug(slug: string): string | null {
  return PI_SLUG_NAMESPACE_TO_ACCOUNT_KEY[namespaceOfModelSlug(slug)] ?? null;
}

/** pi namespaces billed per token, so no subscription window or allowance applies to them, even on
 * an instance that also pools subscriptions (e.g. Vertex Fable beside the proxy's Fable). */
const API_BILLED_SLUG_NAMESPACES = new Set([
  "google-vertex-claude",
  "google-vertex",
  "amazon-bedrock",
  "openai",
]);

export const isApiBilledModelSlug = (slug: string): boolean =>
  API_BILLED_SLUG_NAMESPACES.has(namespaceOfModelSlug(slug));

/** The subscription account keys the health registry tracks (v1: the two pi
 * subscription pools). Derived from the namespace map's values so there is one
 * source of truth. */
const SUBSCRIPTION_ACCOUNT_KEYS = new Set(Object.values(PI_SLUG_NAMESPACE_TO_ACCOUNT_KEY));

/** The modelId (slug tail) of a pi model slug, or the whole string if unslashed. */
function modelIdForModelSlug(slug: string): string {
  const slash = slug.indexOf("/");
  return slash === -1 ? slug : slug.slice(slash + 1);
}

/**
 * Resolves a {@link ModelSelection} to the health-registry pair `(accountKey, modelId)`. pi
 * selections carry a `provider/modelId` slug; direct `codex`/`claudeAgent` ones carry the account
 * in `instanceId`, where the slug alone would read an exhausted thread as healthy. Only the pi-slug
 * shape (`isPiSubscriptionSlug`) is rerouted by failover; gate {@link resolveFailoverTarget} on it.
 */
export function subscriptionScopeForSelection(
  selection: {
    readonly instanceId: string;
    readonly model: string;
  },
  usageSourceInstances: ReadonlySet<string> = EMPTY_STRING_SET,
): {
  readonly accountKey: string | null;
  readonly modelId: string;
  readonly isPiSubscriptionSlug: boolean;
} {
  const slugAccount = accountKeyForModelSlug(selection.model);
  if (slugAccount !== null) {
    return {
      accountKey: slugAccount,
      modelId: modelIdForModelSlug(selection.model),
      isPiSubscriptionSlug: true,
    };
  }
  // An instance declaring its own `usageSources` (a pooled proxy) meters exhaustion under its own
  // instance id, even when the slug namespace has no static mapping (e.g. `cliproxy/*`), so an
  // exhausted pooled instance gates fallback, resume and spawn, not just the pill.
  if (usageSourceInstances.has(selection.instanceId)) {
    return {
      accountKey: selection.instanceId,
      modelId: selection.model,
      isPiSubscriptionSlug: false,
    };
  }
  return {
    accountKey: SUBSCRIPTION_ACCOUNT_KEYS.has(selection.instanceId) ? selection.instanceId : null,
    modelId: selection.model,
    isPiSubscriptionSlug: false,
  };
}

const EMPTY_STRING_SET: ReadonlySet<string> = new Set();

/**
 * The set of provider-instance ids whose config declares subscription-usage
 * sources. Such instances meter exhaustion under their own instance id (see
 * {@link subscriptionScopeForSelection}); pass this into the resolver at every
 * exhaustion-consuming seam so a pooled instance's marks are actually honoured.
 */
export const usageSourceInstances = (
  providerInstances: Readonly<Record<string, { readonly usageSources?: ReadonlyArray<unknown> }>>,
): ReadonlySet<string> =>
  new Set(
    Object.entries(providerInstances).flatMap(([id, cfg]) =>
      (cfg.usageSources?.length ?? 0) > 0 ? [id] : [],
    ),
  );

/**
 * When an exhaustion window resets, phrased relatively ("in ~2h 14m") for server-side messages
 * whose reader's timezone is unknown. Null or invalid `resetsAt` gives "when the limit resets".
 */
export function formatResetHint(resetsAt: string | null, nowMs: number): string {
  if (resetsAt === null) return "when the limit resets";
  const resetMs = Date.parse(resetsAt);
  if (Number.isNaN(resetMs)) return "when the limit resets";
  const deltaMs = resetMs - nowMs;
  if (deltaMs <= 0) return "shortly";
  const mins = Math.round(deltaMs / 60_000);
  const hours = Math.floor(mins / 60);
  const days = Math.floor(hours / 24);
  if (days > 0) return `in ~${days}d ${hours % 24}h`;
  if (hours > 0) return `in ~${hours}h ${mins % 60}m`;
  return mins > 0 ? `in ~${mins}m` : "shortly";
}

/**
 * Subscription-limit wording, distinct from the transient capacity regex. Bare "rate limit" and
 * generic 429/overload are excluded on purpose: they stay on the transient ladder unless an active
 * exhaustion mark corroborates them.
 */
export const PI_QUOTA_ERROR_RE =
  /usage limit|weekly limit|monthly limit|quota|limit reached|reached your .*limit|out of.*(credits|quota)|resets? at|5.?hour limit/i;

/** True when an error message is quota-shaped on wording alone. */
/** @public */
export const classifiesAsQuota = (message: string): boolean => PI_QUOTA_ERROR_RE.test(message);

const normaliseModelScopeName = (value: string): string =>
  value.toLowerCase().replace(/[^a-z0-9]+/g, "");

/**
 * The model ids a scoped window (e.g. "Fable") limits on `accountKey`, keyed as
 * {@link subscriptionScopeForSelection} keys them: an account's own-namespace slugs by tail, a
 * pooled instance's other subscription slugs in full. Every match counts (family-wide allowance).
 */
export const scopedDisplayNameToModelIds = (input: {
  readonly displayName: string;
  readonly modelSlugs: ReadonlyArray<string>;
  readonly accountKey: string;
}): ReadonlyArray<string> => {
  const needle = normaliseModelScopeName(input.displayName);
  if (needle.length === 0) return [];
  const pooled = !SUBSCRIPTION_ACCOUNT_KEYS.has(input.accountKey);
  return [
    ...new Set(
      input.modelSlugs.flatMap((slug) => {
        const slugAccount = accountKeyForModelSlug(slug);
        const meteredHere = pooled
          ? slugAccount === null && !isApiBilledModelSlug(slug)
          : slugAccount === input.accountKey;
        return meteredHere && normaliseModelScopeName(modelIdForModelSlug(slug)).includes(needle)
          ? [pooled ? slug : modelIdForModelSlug(slug)]
          : [];
      }),
    ),
  ];
};
