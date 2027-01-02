// loom: the Deploy row (plans/loom-deploy-redesign §4.3), mounted by one marked line in
// `SettingsPanels.tsx`; the command palette's "Deploy Loom" starts a deploy the same way.
import { useAtomValue } from "@effect/atom-react";
import { deployWords, type LoomDeployState } from "@t3tools/client-runtime/state/loom/deploy";
import {
  isAtomCommandInterrupted,
  runAtomCommand,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import * as Option from "effect/Option";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as Atom from "effect/reactivity/Atom";
import { useState } from "react";

import { useSearchableSetting } from "../components/settings/settingsSearch";
import { SettingsRow } from "../components/settings/settingsLayout";
import { Button } from "../components/ui/button";
import { stackedThreadToast, toastManager } from "../components/ui/toast";
import { appAtomRegistry } from "../rpc/atomRegistry";
import { environmentSummaries } from "../state/presentation";
import { loomCommands } from "./loomGoalState";

const deployState = (environmentId: EnvironmentId) =>
  loomCommands.deploy({ environmentId, input: {} });
const valueOf = (result: AsyncResult.AsyncResult<LoomDeployState, unknown>) =>
  Option.getOrNull(AsyncResult.value(result));

export const useLoomDeploy = (environmentId: EnvironmentId) =>
  valueOf(useAtomValue(deployState(environmentId)));

/** "2:32 pm" today, "11 Nov, 11:55 am" another day. */
export function deployClock(iso: string): string {
  const at = new Date(iso);
  const today = at.toDateString() === new Date().toDateString();
  return at.toLocaleString(undefined, {
    ...(today ? {} : { day: "numeric", month: "short" }),
    hour: "numeric",
    minute: "2-digit",
  });
}

/** The servers this client may deploy: where the palette offers "Deploy Loom". */
export const deployableEnvironmentIdsAtom = Atom.make((get) =>
  get(environmentSummaries.environmentIdsAtom).filter(
    (environmentId) =>
      valueOf(get(deployState(environmentId)))?.available != null &&
      get(loomCommands.startDeploy.permissionAtom(environmentId)),
  ),
).pipe(Atom.withLabel("loom-deploy:deployable"));

const failed = (title: string, result: Parameters<typeof squashAtomCommandFailure>[0]) => {
  const error = squashAtomCommandFailure(result);
  toastManager.add(
    stackedThreadToast({
      type: "error",
      title,
      description: error instanceof Error ? error.message : String(error),
    }),
  );
};

const run = async (
  environmentId: EnvironmentId,
  command: "startDeploy" | "cancelDeploy",
  title: string,
) => {
  const result = await runAtomCommand(appAtomRegistry, loomCommands[command], {
    environmentId,
    input: {},
  });
  if (result._tag === "Failure" && !isAtomCommandInterrupted(result)) failed(title, result);
};

/** Starts at once: the warning every client sees, and Cancel until the switch, cover a mistaken press. */
export const startDeploy = (environmentId: EnvironmentId) =>
  run(environmentId, "startDeploy", "Could not start the deploy");

function LoomDeployRow({ environmentId }: { environmentId: EnvironmentId }) {
  const state = useLoomDeploy(environmentId);
  const canDeploy = useAtomValue(loomCommands.startDeploy.permissionAtom(environmentId));
  const [busy, setBusy] = useState(false);
  const searchableSetting = useSearchableSetting();
  if (state === null) return null;
  const { row, bridgeFault } = deployWords(state, deployClock);
  if (row === null) return null;

  const act = async () => {
    setBusy(true);
    await (row.action === "deploy"
      ? startDeploy(environmentId)
      : run(environmentId, "cancelDeploy", "Could not cancel the deploy"));
    setBusy(false);
  };

  return (
    <SettingsRow
      {...searchableSetting("loom-deploy")}
      description={
        <span className="block">
          {row.text}
          {bridgeFault === null ? null : <span className="mt-1 block">{bridgeFault}</span>}
        </span>
      }
      control={
        row.action === null ? null : (
          <Button
            size="sm"
            variant={row.action === "deploy" ? "default" : "outline"}
            disabled={busy || !canDeploy}
            onClick={() => void act()}
          >
            {row.action === "deploy" ? "Deploy" : "Cancel"}
          </Button>
        )
      }
    />
  );
}

/** One row per selected server that can deploy itself; none anywhere else. */
export function LoomDeployRows({
  environmentIds,
}: {
  readonly environmentIds: ReadonlyArray<EnvironmentId>;
}) {
  return environmentIds.map((environmentId) => (
    <LoomDeployRow key={environmentId} environmentId={environmentId} />
  ));
}
