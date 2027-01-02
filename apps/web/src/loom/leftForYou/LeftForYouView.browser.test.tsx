import type {
  LeftForYouClosed,
  LeftForYouMachine,
  LeftForYouStep,
} from "@t3tools/client-runtime/state/loom/humanSteps";
import { EnvironmentId, ProjectId, ThreadId } from "@t3tools/contracts/baseSchemas";
import type { LoomHumanStepState } from "@t3tools/contracts/orchestrationV2.loom";
import { useState } from "react";
import { describe, expect, it } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";

import "~/index.css";
import { render } from "../../../test/render";
import { LeftForYouView } from "./LeftForYouView";

const sloth: LeftForYouMachine = {
  environmentId: EnvironmentId.make("env-sloth"),
  label: "sloth",
  list: "current",
};
const LONG = `sudo install -m 644 /srv/acme/${"nested-directory-".repeat(12)}/worker.service /etc`;

const row = (id: string, text: string): LeftForYouStep => ({
  environmentId: sloth.environmentId,
  step: {
    stepId: id,
    threadId: ThreadId.make(`thread-${id}`),
    projectId: ProjectId.make("project"),
    threadTitle: `Thread ${id}`,
    text,
    state: "open",
    listedAt: "2026-12-28T10:00:00.000Z",
    stateAt: "2026-12-28T10:00:00.000Z",
  },
  threadTitle: `Thread ${id}`,
  projectTitle: "acme-app",
  machine: null,
});

/** Stands in for the server: a step it accepts moves between the lists, a refused one stays. */
function Harness({
  initial = [],
  machines = [sloth],
  accepts = true,
}: {
  initial?: ReadonlyArray<LeftForYouStep>;
  machines?: ReadonlyArray<LeftForYouMachine>;
  accepts?: boolean;
}) {
  const [rows, setRows] = useState(initial);
  const [shown, setShown] = useState(false);
  const closed: LeftForYouClosed = {
    steps: rows.filter(({ step }) => step.state !== "open"),
    loading: false,
    truncated: false,
    failed: [],
  };
  return (
    <LeftForYouView
      open={{
        steps: rows.filter(({ step }) => step.state === "open"),
        machines,
        complete: machines.every(({ list }) => list === "current"),
      }}
      closed={shown ? closed : null}
      onToggleClosed={() => setShown((value) => !value)}
      onSetState={async (changed, state: LoomHumanStepState) => {
        if (accepts)
          setRows((current) =>
            current.map((entry) =>
              entry.step.stepId === changed.step.stepId
                ? { ...entry, step: { ...entry.step, state } }
                : entry,
            ),
          );
        return accepts;
      }}
    />
  );
}

describe("the Left for you page", () => {
  it("ticks a step off, shows it under Done and dismissed once opened, and puts it back", async () => {
    await using screen = await render(
      <Harness initial={[row("a", "Press it."), row("b", LONG)]} />,
    );
    const open = screen.getByRole("list", { name: "Open steps" }).getByRole("listitem");
    await expect
      .element(screen.getByRole("link", { name: "Thread a" }))
      .toHaveAttribute("href", "/env-sloth/thread-a");
    await userEvent.click(screen.getByRole("checkbox", { name: "Mark done" }).first());
    await expect.poll(() => open.elements().length).toBe(1);

    const section = screen.getByRole("button", { name: /Done and dismissed/ });
    expect(section.element().textContent).toBe("Done and dismissed");
    await userEvent.click(section);
    expect(section.element().textContent).toBe("Done and dismissed1");
    await userEvent.click(screen.getByRole("button", { name: "Put back" }));
    await expect.poll(() => open.elements().length).toBe(2);
  });

  it("gives the tick back when the server refuses it", async () => {
    await using screen = await render(
      <Harness initial={[row("a", "Press it.")]} accepts={false} />,
    );
    const box = screen.getByRole("checkbox", { name: "Mark done" });
    await userEvent.click(box);
    await expect.element(box).toBeEnabled();
    await expect.element(box).not.toBeChecked();
  });

  it("says nothing is left only when every machine has answered", async () => {
    await using screen = await render(<Harness />);
    await expect.element(screen.getByText("Nothing is left for you.")).toBeVisible();
    await screen.rerender(
      <Harness machines={[sloth, { ...sloth, label: "cockpit", list: "unreachable" }]} />,
    );
    await expect.element(screen.getByText(/^cockpit is unreachable/)).toBeVisible();
    expect(screen.getByText("Nothing is left for you.").elements()).toHaveLength(0);
  });

  it("keeps a long unbroken command inside a phone-width row", async () => {
    const container = document.createElement("div");
    container.style.width = "360px";
    document.body.append(container);
    await using screen = await render(<Harness initial={[row("b", `Run \`${LONG}\`.`)]} />, {
      container,
    });
    await expect.element(screen.getByText(/worker\.service/)).toBeVisible();
    expect(container.scrollWidth).toBe(360);
  });
});
