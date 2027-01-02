/** loom: the Left for you page's body. Everything it shows is passed in, so it renders without a server. */
import type {
  LeftForYouClosed,
  LeftForYouMachine,
  LeftForYouOpen,
  LeftForYouStep,
} from "@t3tools/client-runtime/state/loom/humanSteps";
import { formatRelativeTimeLabel } from "@t3tools/client-runtime/relative-time";
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { LoomHumanStepState } from "@t3tools/contracts/orchestrationV2.loom";
import { Link } from "@tanstack/react-router";
import { useMessages } from "gt-react";
import { type ReactNode, useId, useState } from "react";

import ChatMarkdown from "../../components/ChatMarkdown";
import { Button } from "../../components/ui/button";
import { Checkbox } from "../../components/ui/checkbox";
import { CollapsibleSectionHeader } from "../../components/ui/collapsible-section-header";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "../../components/ui/empty";
import { useNowMinute } from "../../hooks/useNowMinute";
import { buildThreadRouteParams } from "../../threadRoutes";

/** Resolves to whether the server took the change. */
export type SetStepState = (row: LeftForYouStep, state: LoomHumanStepState) => Promise<boolean>;

// With `stateAt`, a step ticked off here and put back elsewhere starts afresh, not still held.
const rowKey = ({ environmentId, step }: LeftForYouStep) =>
  `${environmentId}:${step.stepId}:${step.stateAt}`;

function StepRow({
  row,
  disabled,
  onSetState,
}: {
  row: LeftForYouStep;
  disabled: boolean;
  onSetState: SetStepState;
}) {
  const { step } = row;
  const messages = useMessages();
  const nowMinute = useNowMinute();
  const textId = useId();
  // Held after success too: the row leaves when the server's new list arrives.
  const [sent, setSent] = useState<LoomHumanStepState | null>(null);
  const set = async (state: LoomHumanStepState) => {
    setSent(state);
    if (!(await onSetState(row, state))) setSent(null);
  };
  const closed = step.state !== "open";
  const at = formatRelativeTimeLabel(
    closed ? step.stateAt : step.listedAt,
    messages,
    Date.parse(`${nowMinute}:00Z`),
  );
  const inert = disabled || sent !== null;
  return (
    <li className="flex items-start gap-3 px-3.5 py-3">
      {closed ? null : (
        // The box lines up with the first line of the step.
        <span className="flex h-5.5 shrink-0 items-center">
          <Checkbox
            aria-label="Mark done"
            aria-describedby={textId}
            checked={sent === "done"}
            disabled={inert}
            onCheckedChange={() => void set("done")}
          />
        </span>
      )}
      {/* On a phone the button joins the line below, so the step has the row's whole width. */}
      <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1">
        <div id={textId} className="min-w-0 wrap-anywhere max-sm:col-span-2">
          <ChatMarkdown
            text={step.text}
            cwd={undefined}
            environmentId={row.environmentId}
            className="loom-card-markdown text-sm"
          />
        </div>
        <p className="col-start-1 row-start-2 flex min-w-0 flex-wrap content-center gap-x-1.5 text-xs text-muted-foreground">
          {closed ? <Part>{step.state === "done" ? "Done" : "Dismissed"}</Part> : null}
          <Part>
            <Link
              to="/$environmentId/$threadId"
              params={buildThreadRouteParams(scopeThreadRef(row.environmentId, step.threadId))}
              className="min-w-0 truncate rounded-sm text-foreground underline decoration-muted-foreground/50 underline-offset-3 hover:decoration-current focus-visible:outline-2 focus-visible:outline-ring"
            >
              {row.threadTitle}
            </Link>
          </Part>
          {row.projectTitle === null ? null : <Part>{row.projectTitle}</Part>}
          {row.machine === null ? null : <Part>{row.machine}</Part>}
          <Part last>{at}</Part>
        </p>
        <div className="col-start-2 max-sm:row-start-2 max-sm:self-end sm:row-span-2 sm:row-start-1">
          <Button
            size="xs"
            variant="ghost-muted"
            disabled={inert}
            aria-describedby={textId}
            onClick={() => void set(closed ? "open" : "dismissed")}
          >
            {closed ? "Put back" : "Dismiss"}
          </Button>
        </div>
      </div>
    </li>
  );
}

/** One item of the line under a step; its dot stays with it, so no wrapped line starts with one. */
function Part({ children, last = false }: { children: ReactNode; last?: boolean }) {
  return (
    <span className="flex max-w-full min-w-0 gap-x-1.5">
      {children}
      {last ? null : <span aria-hidden>·</span>}
    </span>
  );
}

function StepList({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ul aria-label={label} className="divide-y divide-border rounded-lg border border-border">
      {children}
    </ul>
  );
}

const machineNote = ({ label, list }: LeftForYouMachine) => {
  if (list === "unreachable")
    return `${label} is unreachable, so its steps may be missing or out of date here.`;
  const waiting = `${label} has not sent its list yet.`;
  return list === "silent" ? `${waiting} If it never does, Loom there needs an update.` : waiting;
};

function ClosedSteps({
  closed,
  unreachable,
  onSetState,
}: {
  closed: LeftForYouClosed;
  unreachable: ReadonlySet<string>;
  onSetState: SetStepState;
}) {
  return (
    <>
      {closed.steps.length === 0 ? null : (
        <StepList label="Done and dismissed">
          {closed.steps.map((row) => (
            <StepRow
              key={rowKey(row)}
              row={row}
              disabled={unreachable.has(row.environmentId)}
              onSetState={onSetState}
            />
          ))}
        </StepList>
      )}
      <div className="flex flex-col gap-1 px-2 text-xs text-muted-foreground">
        {closed.loading ? <p>Loading…</p> : null}
        {closed.failed.map((label) => (
          <p key={label}>{`${label}: its done and dismissed steps could not be read.`}</p>
        ))}
        {closed.steps.length === 0 && !closed.loading && closed.failed.length === 0 ? (
          <p>No step has been done or dismissed yet.</p>
        ) : null}
      </div>
    </>
  );
}

export function LeftForYouView({
  open,
  closed,
  onToggleClosed,
  onSetState,
}: {
  open: LeftForYouOpen;
  /** Null while that part is folded: its steps are not read, so their count is not known. */
  closed: LeftForYouClosed | null;
  onToggleClosed: () => void;
  onSetState: SetStepState;
}) {
  const unreachable = new Set<string>(
    open.machines.flatMap((machine) =>
      machine.list === "unreachable" ? [machine.environmentId] : [],
    ),
  );
  const unsure = open.machines.filter((machine) => machine.list !== "current");
  return (
    <>
      {open.steps.length > 0 ? (
        <section className="flex flex-col gap-2">
          <StepList label="Open steps">
            {open.steps.map((row) => (
              <StepRow
                key={rowKey(row)}
                row={row}
                disabled={unreachable.has(row.environmentId)}
                onSetState={onSetState}
              />
            ))}
          </StepList>
          {unsure.length === 0 ? null : (
            <div role="status" className="flex flex-col gap-1 px-2 text-xs text-muted-foreground">
              {unsure.map((machine) => (
                <p key={machine.environmentId}>{machineNote(machine)}</p>
              ))}
            </div>
          )}
        </section>
      ) : (
        <Empty size="compact">
          <EmptyHeader role="status">
            <EmptyTitle>
              {open.complete ? "Nothing is left for you." : "Not every machine has answered yet."}
            </EmptyTitle>
            {open.complete ? (
              <EmptyDescription>
                When an agent finishes and one step is left that only you can take, it is listed
                here.
              </EmptyDescription>
            ) : (
              unsure.map((machine) => (
                <EmptyDescription key={machine.environmentId}>
                  {machineNote(machine)}
                </EmptyDescription>
              ))
            )}
          </EmptyHeader>
        </Empty>
      )}
      <section className="flex flex-col gap-2">
        <CollapsibleSectionHeader
          expanded={closed !== null}
          onClick={onToggleClosed}
          accessory={
            closed === null || (closed.loading && closed.steps.length === 0) ? null : (
              <span className="text-muted-foreground tabular-nums">
                {closed.steps.length}
                {closed.truncated ? "+" : ""}
              </span>
            )
          }
        >
          Done and dismissed
        </CollapsibleSectionHeader>
        {closed === null ? null : (
          <ClosedSteps closed={closed} unreachable={unreachable} onSetState={onSetState} />
        )}
      </section>
    </>
  );
}
