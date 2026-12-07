/**
 * loom: Loom's private git ref namespaces, kept in this leaf so the git driver can filter them
 * without importing the services that write them.
 */

/** A Loom thread's start-of-run tree (`CheckpointService.loomBaselineRef`). */
export const LOOM_BASELINE_REFS_PREFIX = "refs/t3/loom-baseline";
/** Review snapshots (`ReviewSnapshotService`). */
export const LOOM_REVIEW_REFS_PREFIX = "refs/t3/loom-review";

const PRIVATE_PREFIXES = [`${LOOM_BASELINE_REFS_PREFIX}/`, `${LOOM_REVIEW_REFS_PREFIX}/`];

/**
 * `git show-ref` output without Loom's refs, as upstream drops its checkpoint refs, so a Loom
 * turn writing them is not a branch-picker ref change.
 */
export const filterLoomPrivateRefs = (stdout: string): string =>
  stdout.includes("refs/t3/loom-")
    ? stdout
        .split("\n")
        .filter((line) => {
          const ref = line.slice(line.indexOf(" ") + 1);
          return !PRIVATE_PREFIXES.some((prefix) => ref.startsWith(prefix));
        })
        .join("\n")
    : stdout;
