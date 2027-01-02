/** loom: the Left for you page without a server. Steps move between its two lists as they are set. */
import type {
  LeftForYouMachine,
  LeftForYouStep,
} from "@t3tools/client-runtime/state/loom/humanSteps";
import { EnvironmentId, ProjectId, ThreadId } from "@t3tools/contracts/baseSchemas";
import type { LoomHumanStep, LoomHumanStepState } from "@t3tools/contracts/orchestrationV2.loom";
import { useState } from "react";

import { WorkspacePageContainer } from "../components/WorkspacePageContainer";
import { LeftForYouView } from "../loom/leftForYou/LeftForYouView";
import type { PreviewFixture, PreviewGroup } from "./fixtures";

const alder: LeftForYouMachine = {
  environmentId: EnvironmentId.make("preview-alder"),
  label: "alder",
  list: "current",
};
const juniper: LeftForYouMachine = {
  environmentId: EnvironmentId.make("preview-juniper"),
  label: "juniper",
  list: "current",
};

const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();

const left = (
  id: string,
  text: string,
  hours: number,
  row: Pick<LeftForYouStep, "threadTitle" | "projectTitle">,
  machine = alder,
  state: LoomHumanStepState = "open",
): LeftForYouStep => ({
  environmentId: machine.environmentId,
  step: {
    stepId: id,
    threadId: ThreadId.make(`preview-left-${id}`),
    projectId: ProjectId.make("preview-left-project"),
    threadTitle: row.threadTitle,
    text,
    state,
    listedAt: hoursAgo(hours),
    stateAt: hoursAgo(state === "open" ? hours : hours / 2),
  } satisfies LoomHumanStep,
  machine: machine.label,
  ...row,
});

const STEPS = [
  left(
    "reload",
    "In Home Assistant, open **Developer tools** and press **Reload automations**, so the office heating uses 6:30 and 18:00.",
    5,
    { threadTitle: "Office heating times", projectTitle: "office-config" },
  ),
  left(
    "pair",
    "Hold the pairing button on the garage hub for 5 seconds; it then joins by itself.",
    26,
    { threadTitle: "Garage hub offline", projectTitle: "home-assistant" },
    juniper,
  ),
  left(
    "install",
    "On app1, run `sudo install -m 644 /srv/acme/ops/systemd/acme-worker.service /etc/systemd/system/ && sudo systemctl daemon-reload` so the worker gets its 1 GB memory limit.",
    50,
    { threadTitle: "Nightly PDF render killed for memory", projectTitle: "acme-app" },
  ),
  left(
    "unbroken",
    'Paste this into the router\'s custom rules:\n\n```sh\niptables -t nat -A PREROUTING -i eth0 -p tcp --dport 8443 -j DNAT --to-destination 192.168.20.15:8443 -m comment --comment "acme staging over the office line"\n```\n\nThen open https://staging.acme.example/health/deep?include=database,queue,object-storage&format=verbose&since=2026-12-24T00:00:00Z and check that it answers.',
    75,
    {
      threadTitle:
        "Staging is unreachable from the office network after the router was replaced on Christmas Eve",
      projectTitle: "acme-infrastructure",
    },
  ),
  left(
    "done",
    "Renew the `acme.example` domain at the registrar.",
    120,
    { threadTitle: "Certificate warnings on the shop", projectTitle: "acme-app" },
    alder,
    "done",
  ),
  left(
    "dismissed",
    "Turn the old print server off at the wall.",
    200,
    { threadTitle: "Retire the print server", projectTitle: "office-config" },
    juniper,
    "dismissed",
  ),
];

function Page({
  steps: initial,
  machines,
}: {
  steps: ReadonlyArray<LeftForYouStep>;
  machines: ReadonlyArray<LeftForYouMachine>;
}) {
  const [steps, setSteps] = useState(initial);
  const [showClosed, setShowClosed] = useState(false);
  return (
    <div className="h-full overflow-y-auto">
      <WorkspacePageContainer>
        <LeftForYouView
          open={{
            steps: steps.filter(({ step }) => step.state === "open"),
            machines,
            complete: machines.every(({ list }) => list === "current"),
          }}
          closed={
            showClosed
              ? {
                  steps: steps.filter(({ step }) => step.state !== "open"),
                  loading: false,
                  truncated: false,
                  failed: [],
                }
              : null
          }
          onToggleClosed={() => setShowClosed((shown) => !shown)}
          onSetState={async (changed, state) => {
            const stateAt = new Date().toISOString();
            setSteps((current) =>
              current.map((row) =>
                row.step.stepId === changed.step.stepId
                  ? { ...row, step: { ...row.step, state, stateAt } }
                  : row,
              ),
            );
            return true;
          }}
        />
      </WorkspacePageContainer>
    </div>
  );
}

const fixtures: ReadonlyArray<PreviewFixture> = [
  {
    id: "left-for-you-open",
    title: "Steps from two machines",
    description: "Long commands wrap inside the row.",
    render: () => <Page key="open" steps={STEPS} machines={[alder, juniper]} />,
  },
  {
    id: "left-for-you-unreachable",
    title: "One machine unreachable",
    description: "Its steps stay listed but cannot be set, and the page says so.",
    render: () => (
      <Page
        key="unreachable"
        steps={STEPS}
        machines={[alder, { ...juniper, list: "unreachable" }]}
      />
    ),
  },
  {
    id: "left-for-you-unknown",
    title: "No steps, but a machine has not answered",
    description: "Never claims that nothing is left before every machine has sent its list.",
    render: () => (
      <Page key="unknown" steps={[]} machines={[alder, { ...juniper, list: "silent" }]} />
    ),
  },
  {
    id: "left-for-you-empty",
    title: "Nothing left",
    render: () => <Page key="empty" steps={[]} machines={[alder, juniper]} />,
  },
];

export const LEFT_FOR_YOU_PREVIEW_GROUP: PreviewGroup = {
  id: "loom-left-for-you",
  title: "Loom Left for you page",
  fixtures,
};
