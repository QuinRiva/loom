// oxlint-disable effecttsgo/node-builtin-import -- a pure path derivation, no service needed.
/**
 * Loom's durable directories under the server's state dir, derived here so upstream's `config.ts`
 * stays untouched. The names are V1's exactly, so the importer finds existing reports, briefs and
 * launch identities where V1 left them.
 */
import * as NodePath from "node:path";

import type { ServerDerivedPaths } from "../config.ts";

export const loomPaths = (config: Pick<ServerDerivedPaths, "stateDir">) => ({
  workstreamReportsDir: NodePath.join(config.stateDir, "workstream-reports"),
  workstreamBriefsDir: NodePath.join(config.stateDir, "workstream-briefs"),
  workstreamLaunchIdentityDir: NodePath.join(config.stateDir, "workstream-launch-identity"),
  workstreamPromptDebugDir: NodePath.join(config.stateDir, "prompt-debug"),
  workstreamConsultsDir: NodePath.join(config.stateDir, "workstream-consults"),
  // The release runner and loom-deploy write these (plans/loom-deploy-redesign/plan.mdx §4.2).
  deployNoticePath: NodePath.join(config.stateDir, "deploy-notice.json"),
  deployStatusPath: NodePath.join(config.stateDir, "deploy-status.json"),
  // loom-deploy's phone app build writes this (plans/mobile-self-hosted-updates/plan.mdx §3).
  mobileAppPath: NodePath.join(config.stateDir, "mobile-app.json"),
});

/** Loom's command shims (`git`, `vp`, …), first on the PATH of the shells it spawns. */
export const loomShimDir = (config: Pick<ServerDerivedPaths, "providerStatusCacheDir">) =>
  NodePath.join(config.providerStatusCacheDir, "loom-bin");

export type LoomPaths = ReturnType<typeof loomPaths>;

/**
 * A thread's captured system prompt (the pi prompt-debug part writes them): `latest`
 * is rewritten at every agent start, `first` is the kickoff, written once. The
 * session profile hands `latest` to pi; `loom.promptCapture` hands both to clients.
 */
export const promptCapturePathsOf = (
  config: Pick<ServerDerivedPaths, "stateDir">,
  threadId: string,
) => {
  const stem = NodePath.join(
    loomPaths(config).workstreamPromptDebugDir,
    threadId.replace(/[^A-Za-z0-9._-]/g, "_"),
  );
  return { latest: `${stem}.md`, first: `${stem}.first.md` };
};
