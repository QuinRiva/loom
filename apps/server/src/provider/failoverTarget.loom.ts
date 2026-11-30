/**
 * The reroute decision for the single `providerFailover.fallbackTarget` slug: take it only when it
 * is another vendor or another model family behind the same one (Fable → Opus on CLI Proxy, whose
 * account rotation covers only the same model), since a family's allowance limits every version.
 *
 * @module provider/failoverTarget
 */

/** Vendor and model family of a pi slug, versions dropped (`cliproxy/claude-fable-5-2` →
 * `cliproxy/claude-fable`). */
const slugFamily = (slug: string): string => {
  const segments = slug.split("-");
  const version = segments.findIndex((segment, index) => index > 0 && /^\d/.test(segment));
  return version === -1 ? slug : segments.slice(0, version).join("-");
};

/**
 * The fallback slug when it is set, routable on the thread's provider (`catalogue`), of another
 * vendor or model family than `intendedSlug`, and not itself exhausted; otherwise `undefined`.
 */
export const resolveFailoverTarget = (input: {
  readonly intendedSlug: string;
  readonly fallbackTarget: string | null;
  readonly catalogue: ReadonlySet<string>;
  readonly isExhausted: (slug: string) => boolean;
}): string | undefined => {
  const target = input.fallbackTarget;
  return target !== null &&
    input.catalogue.has(target) &&
    slugFamily(target) !== slugFamily(input.intendedSlug) &&
    !input.isExhausted(target)
    ? target
    : undefined;
};
