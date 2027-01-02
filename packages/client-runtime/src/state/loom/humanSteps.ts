/**
 * Left for you: the steps finished roots left that only the human can take, from every machine this
 * client has on, as one list. Open steps arrive on each machine's shell stream; done and dismissed
 * ones are read when asked for. Only the human changes a step, and no agent is told.
 */
import type { CommandId, EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type { ScopedProjectRef, ScopedThreadRef } from "@t3tools/contracts/environment";
import type { OrchestrationV2Command } from "@t3tools/contracts/orchestrationV2";
import type { LoomHumanStep, LoomHumanStepState } from "@t3tools/contracts/orchestrationV2.loom";
import { LOOM_WS_METHODS } from "@t3tools/contracts/rpc.loom";
import * as Option from "effect/Option";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as Atom from "effect/reactivity/Atom";

import type { EnvironmentConnectionPhase } from "../../connection/presentation.ts";
import type { EnvironmentRegistry } from "../../connection/registry.ts";
import { type EnvironmentCatalogState, enabledEnvironmentIds } from "../connections.ts";
import { parseProjectKey, parseThreadKey, projectKey, threadKey } from "../entities.ts";
import type { EnvironmentShellState } from "../environmentShells.ts";
import { createEnvironmentRpcQueryAtomFamily } from "../runtime.ts";

/** The most done and dismissed steps read from one machine. */
const CLOSED_HUMAN_STEPS_LIMIT = 50;

export interface LeftForYouStep {
  readonly environmentId: EnvironmentId;
  readonly step: LoomHumanStep;
  /** The thread's title now when this client holds it, else the one stored on the step. */
  readonly threadTitle: string;
  readonly projectTitle: string | null;
  /** Null while this client has one machine: naming it says nothing. */
  readonly machine: string | null;
}

export interface LeftForYouMachine {
  readonly environmentId: EnvironmentId;
  readonly label: string;
  /**
   * `current`: its open steps are the ones listed. Otherwise the list may be missing some. `silent`:
   * the rest of its data arrived and no list ever did, as from a server built before the list.
   */
  readonly list: "current" | "awaited" | "silent" | "unreachable";
}

export interface LeftForYouOpen {
  /** Newest first. */
  readonly steps: ReadonlyArray<LeftForYouStep>;
  readonly machines: ReadonlyArray<LeftForYouMachine>;
  /** Every machine has sent its list, so an empty one means nothing is left. */
  readonly complete: boolean;
}

export interface LeftForYouClosed {
  /** Last closed first. */
  readonly steps: ReadonlyArray<LeftForYouStep>;
  readonly loading: boolean;
  /** A machine has more than it was asked for. */
  readonly truncated: boolean;
  /** Labels of the machines whose closed steps could not be read. */
  readonly failed: ReadonlyArray<string>;
}

type Dated = "listedAt" | "stateAt";
const newestFirst = (steps: ReadonlyArray<LeftForYouStep>, date: Dated) =>
  [...steps].sort((a, b) => Date.parse(b.step[date]) - Date.parse(a.step[date]));

const stepKey = (environmentId: EnvironmentId, step: LoomHumanStep) =>
  `${environmentId}\u0000${step.stepId}`;

/** The command that ticks a step off, dismisses it, or (`open`) puts it back. */
export const humanStepCommand = (
  step: LoomHumanStep,
  state: LoomHumanStepState,
  meta: { readonly commandId: CommandId; readonly createdAt: string },
): OrchestrationV2Command => ({
  type: "thread.human-step.set",
  ...meta,
  threadId: step.threadId,
  stepId: step.stepId,
  state,
});

export function createLeftForYouAtoms<R, E>(input: {
  readonly runtime: Atom.AtomRuntime<EnvironmentRegistry | R, E>;
  readonly catalogValueAtom: Atom.Atom<EnvironmentCatalogState>;
  readonly connectionPhaseAtom: (
    environmentId: EnvironmentId,
  ) => Atom.Atom<EnvironmentConnectionPhase | undefined>;
  readonly shellStateValueAtom: (
    environmentId: EnvironmentId,
  ) => Atom.Atom<Pick<EnvironmentShellState, "humanSteps" | "status">>;
  readonly threadShellAtom: (ref: ScopedThreadRef) => Atom.Atom<{ readonly title: string } | null>;
  readonly projectAtom: (ref: ScopedProjectRef) => Atom.Atom<{ readonly title: string } | null>;
  /** A client served by a machine knows it is missing until the catalog lists it. */
  readonly requiresPrimaryEnvironment: boolean;
}) {
  // One value each, so a thread streaming or a shell push leaves the list below alone.
  const heldAtom = Atom.family((environmentId: EnvironmentId) =>
    Atom.make((get) => get(input.shellStateValueAtom(environmentId)).humanSteps).pipe(
      Atom.withLabel(`left-for-you-held:${environmentId}`),
    ),
  );
  const listAtom = Atom.family((environmentId: EnvironmentId) =>
    Atom.make((get): LeftForYouMachine["list"] => {
      const phase = get(input.connectionPhaseAtom(environmentId));
      // `available` is a machine this client has not begun to connect to yet.
      if (phase === undefined || phase === "available" || phase === "connecting") return "awaited";
      if (phase !== "connected") return "unreachable";
      const { humanSteps, status } = get(input.shellStateValueAtom(environmentId));
      if (humanSteps !== undefined) return humanSteps.current ? "current" : "awaited";
      return status === "live" ? "silent" : "awaited";
    }).pipe(Atom.withLabel(`left-for-you-list:${environmentId}`)),
  );
  const threadTitleAtom = Atom.family((key: string) =>
    Atom.make((get) => get(input.threadShellAtom(parseThreadKey(key)))?.title ?? null),
  );
  const projectTitleAtom = Atom.family((key: string) =>
    Atom.make((get) => get(input.projectAtom(parseProjectKey(key)))?.title ?? null),
  );

  const machinesAtom = Atom.make((get): ReadonlyArray<LeftForYouMachine> => {
    const catalog = get(input.catalogValueAtom);
    return [...enabledEnvironmentIds(catalog)].map((environmentId) => ({
      environmentId,
      label: catalog.entries.get(environmentId)!.target.label,
      list: get(listAtom(environmentId)),
    }));
  }).pipe(Atom.withLabel("left-for-you-machines"));

  const present = (
    get: Atom.AtomContext,
    machines: ReadonlyArray<LeftForYouMachine>,
    { environmentId, label }: LeftForYouMachine,
    steps: ReadonlyArray<LoomHumanStep>,
  ): ReadonlyArray<LeftForYouStep> =>
    steps.map((step) => ({
      environmentId,
      step,
      threadTitle:
        get(threadTitleAtom(threadKey({ environmentId, threadId: step.threadId }))) ??
        step.threadTitle,
      projectTitle: get(projectTitleAtom(projectKey({ environmentId, projectId: step.projectId }))),
      machine: machines.length > 1 ? label : null,
    }));

  const openAtom = Atom.make((get): LeftForYouOpen => {
    const catalog = get(input.catalogValueAtom);
    const machines = get(machinesAtom);
    const catalogComplete =
      catalog.isReady &&
      (!input.requiresPrimaryEnvironment ||
        [...catalog.entries.values()].some(
          (entry) => entry.target._tag === "PrimaryConnectionTarget",
        ));
    return {
      steps: newestFirst(
        machines.flatMap((machine) =>
          present(get, machines, machine, get(heldAtom(machine.environmentId))?.steps ?? []),
        ),
        "listedAt",
      ),
      machines,
      complete:
        catalogComplete &&
        machines.length > 0 &&
        machines.every((machine) => machine.list === "current"),
    };
  }).pipe(Atom.withLabel("left-for-you-open"));

  const closedQuery = createEnvironmentRpcQueryAtomFamily(input.runtime, {
    label: `environment-data:${LOOM_WS_METHODS.humanStepsClosed}`,
    tag: LOOM_WS_METHODS.humanStepsClosed,
    staleTimeMs: 0,
    idleTtlMs: 5 * 60_000,
    // A step closed or put back anywhere changes the open list, which every client is sent.
    refreshTrigger: ({ environmentId }) => heldAtom(environmentId),
  });

  const closedAtom = Atom.make((get): LeftForYouClosed => {
    const machines = get(machinesAtom);
    const open = new Set(
      get(openAtom).steps.map(({ environmentId, step }) => stepKey(environmentId, step)),
    );
    const answers = machines.map((machine) => {
      const result = get(
        closedQuery({
          environmentId: machine.environmentId,
          input: { limit: CLOSED_HUMAN_STEPS_LIMIT },
        }),
      );
      return {
        machine,
        steps: Option.getOrNull(AsyncResult.value(result))?.steps ?? null,
        failed: result._tag === "Failure" && !result.waiting,
      };
    });
    return {
      steps: newestFirst(
        answers.flatMap(({ machine, steps }) =>
          present(
            get,
            machines,
            machine,
            // A step just put back is in the open list before the closed ones are read again.
            (steps ?? []).filter((step) => !open.has(stepKey(machine.environmentId, step))),
          ),
        ),
        "stateAt",
      ),
      loading: answers.some(
        ({ machine, steps, failed }) => steps === null && !failed && machine.list !== "unreachable",
      ),
      truncated: answers.some(({ steps }) => (steps?.length ?? 0) >= CLOSED_HUMAN_STEPS_LIMIT),
      failed: answers.flatMap(({ machine, steps, failed }) =>
        steps === null && (failed || machine.list === "unreachable") ? [machine.label] : [],
      ),
    };
  }).pipe(Atom.withLabel("left-for-you-closed"));

  return {
    openAtom,
    openCountAtom: Atom.make((get) => get(openAtom).steps.length).pipe(
      Atom.withLabel("left-for-you-open-count"),
    ),
    closedAtom,
  };
}
