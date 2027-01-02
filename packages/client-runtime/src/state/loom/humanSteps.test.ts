import { EnvironmentId, ProjectId, ThreadId } from "@t3tools/contracts/baseSchemas";
import type { LoomHumanStep } from "@t3tools/contracts/orchestrationV2.loom";
import { describe, expect, it } from "vite-plus/test";
import * as Layer from "effect/Layer";
import * as Atom from "effect/reactivity/Atom";
import * as AtomRegistry from "effect/reactivity/AtomRegistry";

import type { EnvironmentConnectionPhase } from "../../connection/presentation.ts";
import type { EnvironmentCatalogState } from "../connections.ts";
import type { EnvironmentShellStatus } from "../environmentShells.ts";
import type { LoomHeldHumanSteps } from "../shellHumanSteps.loom.ts";
import { createLeftForYouAtoms } from "./humanSteps.ts";

const sloth = EnvironmentId.make("env-sloth");
const cockpit = EnvironmentId.make("env-cockpit");

const step = (stepId: string, listedAt: string): LoomHumanStep => ({
  stepId,
  threadId: ThreadId.make(`thread-${stepId}`),
  projectId: ProjectId.make("project"),
  threadTitle: `Stored ${stepId}`,
  text: `Do ${stepId}`,
  state: "open",
  listedAt,
  stateAt: listedAt,
});

const held = (...steps: ReadonlyArray<LoomHumanStep>): LoomHeldHumanSteps => ({
  steps,
  current: true,
});

interface Machine {
  readonly id: EnvironmentId;
  readonly held?: LoomHeldHumanSteps;
  readonly phase?: EnvironmentConnectionPhase;
  readonly status?: EnvironmentShellStatus;
  readonly enabled?: boolean;
}

function setup(
  machines: ReadonlyArray<Machine>,
  options: { readonly isReady?: boolean; readonly requiresPrimaryEnvironment?: boolean } = {},
) {
  const find = (id: EnvironmentId) => machines.find((machine) => machine.id === id)!;
  const catalog = {
    isReady: options.isReady ?? true,
    entries: new Map(
      machines.map(({ id, enabled = true }) => [
        id,
        { enabled, target: { _tag: "BearerConnectionTarget", label: id.slice(4) } },
      ]),
    ),
  } as unknown as EnvironmentCatalogState;
  const atoms = createLeftForYouAtoms({
    runtime: Atom.runtime(Layer.empty) as never,
    catalogValueAtom: Atom.make(catalog),
    connectionPhaseAtom: (id) => Atom.make(find(id).phase ?? "connected"),
    shellStateValueAtom: (id) => {
      const { held: humanSteps, status = "live" } = find(id);
      return Atom.make(humanSteps === undefined ? { status } : { status, humanSteps });
    },
    threadShellAtom: ({ threadId }) =>
      Atom.make(threadId === "thread-held" ? { title: "Renamed since" } : null),
    projectAtom: () => Atom.make({ title: "acme-app" }),
    requiresPrimaryEnvironment: options.requiresPrimaryEnvironment ?? false,
  });
  const registry = AtomRegistry.make();
  return { registry, atoms, open: () => registry.get(atoms.openAtom) };
}

describe("the Left for you list", () => {
  it("merges every machine's steps newest first, with the held thread's title and the machine", () => {
    const { open, registry, atoms } = setup([
      {
        id: sloth,
        held: held(
          step("held", "2026-12-28T10:00:00.000Z"),
          step("old", "2026-12-20T10:00:00.000Z"),
        ),
      },
      { id: cockpit, held: held(step("mid", "2026-12-25T10:00:00.000Z")) },
    ]);
    expect(open().steps.map((row) => [row.threadTitle, row.projectTitle, row.machine])).toEqual([
      ["Renamed since", "acme-app", "sloth"],
      ["Stored mid", "acme-app", "cockpit"],
      ["Stored old", "acme-app", "sloth"],
    ]);
    expect(registry.get(atoms.openCountAtom)).toBe(3);
  });

  it("names no machine while only one is on", () => {
    const { open } = setup([
      { id: sloth, held: held(step("a", "2026-12-28T10:00:00.000Z")) },
      { id: cockpit, held: held(step("b", "2026-12-28T10:00:00.000Z")), enabled: false },
    ]);
    expect(open().steps.map((row) => [row.step.stepId, row.machine])).toEqual([["a", null]]);
  });

  it("is complete only once every machine has sent its list on this connection", () => {
    const state = (machine: Omit<Machine, "id">) => {
      const { complete, machines } = setup([
        { id: sloth, held: held() },
        { id: cockpit, ...machine },
      ]).open();
      return [complete, machines[1]?.list];
    };
    expect(state({ held: held() })).toEqual([true, "current"]);
    expect(state({ phase: "available" })).toEqual([false, "awaited"]);
    expect(state({ status: "synchronizing" })).toEqual([false, "awaited"]);
    expect(state({})).toEqual([false, "silent"]);
    expect(state({ held: { steps: [], current: false } })).toEqual([false, "awaited"]);
    expect(state({ held: held(), phase: "reconnecting" })).toEqual([false, "unreachable"]);
    expect(state({ held: held(), phase: "offline" })).toEqual([false, "unreachable"]);
  });

  it("is not complete before the catalog is, nor with no machine at all", () => {
    expect(setup([{ id: sloth, held: held() }], { isReady: false }).open().complete).toBe(false);
    expect(
      setup([{ id: sloth, held: held() }], { requiresPrimaryEnvironment: true }).open().complete,
    ).toBe(false);
    expect(setup([]).open().complete).toBe(false);
  });
});
