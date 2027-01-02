/**
 * loom: a thread on a linked machine, as the cross-machine tools leave one named here
 * (plans/cross-environment-threads/plan.mdx §4): which machines `via` still links to, and opening
 * such a thread. A client connected to that machine itself opens it there; otherwise it opens
 * upstream's read-only view through `via`, in `panelRef`'s right panel or the main view as asked.
 */
import { useAtomValue } from "@effect/atom-react";
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { linkedEnvironmentNames } from "@t3tools/client-runtime/link-request";
import {
  resolveSideThreadOpenTarget,
  type SideThreadOpenIntent,
} from "@t3tools/client-runtime/side-thread";
import type { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import type { SideThreadOpenTarget } from "@t3tools/contracts/settings";
import { useNavigate } from "@tanstack/react-router";
import { MessagesSquareIcon } from "lucide-react";
import * as Atom from "effect/reactivity/Atom";
import { createContext, use } from "react";

import { ContextChip, ContextChipLabel } from "../components/ContextChip";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../components/ui/tooltip";
import { useSideThreadTrigger } from "../hooks/useSideThreadTrigger";
import { getClientSettings } from "../hooks/useSettings";
import { linkedThreadRouteParams } from "../linkedThreadSurface";
import { useRightPanelStore } from "../rightPanelStore";
import { useConnectedEnvironmentIds, useEnvironmentIdentities } from "../state/environments";
import { offersLinkedEnvironmentsAtom, peerLinkEnvironment } from "../state/peerLinks";
import { useEnvironmentQuery } from "../state/query";
import { buildThreadRouteParams } from "../threadRoutes";

const NOT_OFFERED = Atom.make(false).pipe(Atom.withLabel("loom-remote-thread:not-offered"));
const NO_MACHINES: ReadonlyMap<EnvironmentId, string> = new Map();

/** Fixed linked machines in place of the server's list: the `/preview` harness has no server. */
export const FixedLinkedMachinesContext = createContext<
  ReadonlyMap<EnvironmentId, string> | undefined
>(undefined);

export interface RemoteThreadOpen {
  readonly environmentId: EnvironmentId;
  readonly threadId: ThreadId;
  readonly title: string | null;
  /** The machine's name as the caller recorded it, for when the links are unknown or gone. */
  readonly label: string | null;
  readonly panelRef: ScopedThreadRef | null;
  readonly intent: SideThreadOpenIntent;
}

/**
 * The machines `via` links to by name (null until known, so a row never flashes as unlinked), and
 * an opener returning where the thread went. `via` null reads nothing.
 */
export function useRemoteThreads(via: EnvironmentId | null) {
  const navigate = useNavigate();
  const connected = useConnectedEnvironmentIds();
  const identities = useEnvironmentIdentities();
  const offered = useAtomValue(via === null ? NOT_OFFERED : offersLinkedEnvironmentsAtom(via));
  const links = useEnvironmentQuery(
    offered && via !== null ? peerLinkEnvironment.names({ environmentId: via, input: {} }) : null,
  );
  const fixed = use(FixedLinkedMachinesContext);
  const machines =
    fixed ??
    (via === null || !offered
      ? NO_MACHINES
      : links.data === null
        ? null
        : linkedEnvironmentNames({ links: links.data.links, environments: identities }));
  const open = (input: RemoteThreadOpen): SideThreadOpenTarget => {
    if (connected.includes(input.environmentId) || via === null) {
      void navigate({
        to: "/$environmentId/$threadId",
        params: buildThreadRouteParams(scopeThreadRef(input.environmentId, input.threadId)),
      });
      return "main";
    }
    const target = {
      viaEnvironmentId: via,
      environmentId: input.environmentId,
      threadId: input.threadId,
      label: machines?.get(input.environmentId) ?? input.label ?? "another machine",
      title: input.title,
    };
    const place = resolveSideThreadOpenTarget({
      preference: getClientSettings().sideThreadOpenTarget,
      intent: input.intent,
      panelAvailable: input.panelRef !== null,
    });
    if (place === "panel" && input.panelRef !== null) {
      useRightPanelStore.getState().openLinkedThread(input.panelRef, target);
    } else {
      void navigate({
        to: "/linked/$viaEnvironmentId/$linkedEnvironmentId/$linkedThreadId",
        params: linkedThreadRouteParams(target),
      });
    }
    return place;
  };
  return { machines, open };
}

/**
 * A chip for a thread on another machine, "«title» on «machine»", opening it as `useRemoteThreads`
 * does. `machine.environmentId` null (a machine named but not matched to a link) or a link that
 * is gone renders it muted; only the former is inert.
 */
export function RemoteThreadChip({
  viaEnvironmentId,
  machine,
  threadId,
  title,
  panelRef,
}: {
  viaEnvironmentId: EnvironmentId;
  machine: { readonly environmentId: EnvironmentId | null; readonly label: string };
  threadId: ThreadId | null;
  title: string | null;
  panelRef: ScopedThreadRef | null;
}) {
  const { machines, open } = useRemoteThreads(viaEnvironmentId);
  const trigger = useSideThreadTrigger();
  const environmentId = machine.environmentId;
  const label = (environmentId && machines?.get(environmentId)) || machine.label;
  const gone = machines !== null && (environmentId === null || !machines.has(environmentId));
  const text = `${title || "a thread"} on ${label}`;
  const openable = environmentId !== null && threadId !== null;
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <ContextChip
            kind="thread"
            {...(gone ? { state: "unresolved" as const } : {})}
            render={
              openable ? (
                <button
                  type="button"
                  {...trigger(
                    (intent) => open({ environmentId, threadId, title, label, panelRef, intent }),
                    { panel: panelRef !== null },
                  )}
                />
              ) : undefined
            }
            aria-label={`Thread, ${text}`}
          />
        }
      >
        <MessagesSquareIcon />
        <ContextChipLabel>{text}</ContextChipLabel>
      </TooltipTrigger>
      <TooltipPopup side="top">
        {gone ? `${label} is no longer linked` : `Read the thread on ${label}`}
      </TooltipPopup>
    </Tooltip>
  );
}
