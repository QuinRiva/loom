/** loom: every step a finished thread left for the human, across threads, projects and machines. */
import { useAtomValue } from "@effect/atom-react";
import {
  humanStepCommand,
  type LeftForYouClosed,
} from "@t3tools/client-runtime/state/loom/humanSteps";
import { CommandId } from "@t3tools/contracts/baseSchemas";
import * as Atom from "effect/reactivity/Atom";
import { useState } from "react";

import { WorkspaceBreadcrumb, WorkspaceBreadcrumbItem } from "../../components/WorkspaceBreadcrumb";
import { WorkspacePageContainer } from "../../components/WorkspacePageContainer";
import { WorkspacePageHeader } from "../../components/WorkspacePageHeader";
import { SidebarInset } from "../../components/ui/sidebar";
import { isElectron } from "../../env";
import { randomUUID } from "../../lib/utils";
import { workspaceAreaProps } from "../../lib/workspaceFocus";
import { orchestrationEnvironment } from "../../state/orchestration";
import { useAtomCommand } from "../../state/use-atom-command";
import { reportFailure } from "../sidebarGoalActions";
import { leftForYou } from "./leftForYouState";
import { LeftForYouView, type SetStepState } from "./LeftForYouView";

const UNREAD_ATOM = Atom.make<LeftForYouClosed | null>(null).pipe(
  Atom.withLabel("left-for-you-closed:unread"),
);

export function LeftForYouPage() {
  const open = useAtomValue(leftForYou.openAtom);
  const [showClosed, setShowClosed] = useState(false);
  const closed = useAtomValue(showClosed ? leftForYou.closedAtom : UNREAD_ATOM);
  const dispatch = useAtomCommand(orchestrationEnvironment.v2.dispatchCommand);
  const setStepState: SetStepState = async ({ environmentId, step }, state) => {
    const result = await dispatch({
      environmentId,
      input: humanStepCommand(step, state, {
        commandId: CommandId.make(randomUUID()),
        createdAt: new Date().toISOString(),
      }),
    });
    reportFailure("The step was not changed")(result);
    return result._tag === "Success";
  };

  return (
    <SidebarInset
      {...workspaceAreaProps("left-for-you", 1)}
      className="h-dvh min-h-0 overflow-hidden overscroll-y-none"
    >
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden bg-background">
        <WorkspacePageHeader electron={isElectron} className="relative bg-background">
          <WorkspaceBreadcrumb ariaLabel="Left for you breadcrumb">
            <WorkspaceBreadcrumbItem current>
              <h1 className="truncate">Left for you</h1>
            </WorkspaceBreadcrumbItem>
          </WorkspaceBreadcrumb>
          {open.steps.length === 0 ? null : (
            <span className="text-xs text-muted-foreground tabular-nums">
              {open.steps.length} open
            </span>
          )}
        </WorkspacePageHeader>
        <div className="topbar-scroll-fade scrollbar-gutter-both min-h-0 flex-1 overflow-y-auto">
          <WorkspacePageContainer>
            <LeftForYouView
              open={open}
              closed={closed}
              onToggleClosed={() => setShowClosed((shown) => !shown)}
              onSetState={setStepState}
            />
          </WorkspacePageContainer>
        </div>
      </div>
    </SidebarInset>
  );
}
