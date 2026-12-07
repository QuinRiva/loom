/**
 * The sending half of a crossing (plans/cross-environment-threads/plan.mdx §2): finds the machine
 * an agent names and calls its hidden `loom_link_*` tool through upstream's `PeerMcpClient`. Every
 * failure reads as a §5.2 sentence, or in upstream's own words when none matches.
 */
import {
  LOOM_LINK_CONSULT_TOOL,
  LOOM_LINK_SEARCH_TOOL,
  type OrchestratorMcpFailure,
  type PeerLinkName,
} from "@t3tools/contracts";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import type * as Schema from "effect/Schema";

import { assertNotLinked } from "../../mcp/linkOrigin.ts";
import type { WorkstreamCaller } from "../../mcp/toolkits/workstream/authorisation.ts";
import { LoomToolError } from "../../mcp/toolkits/workstream/defs.ts";
import { requireShell } from "../../mcp/toolkits/workstream/handlers/shared.ts";
import * as PeerLinks from "../../peer/PeerLinks.ts";
import * as PeerMcpClient from "../../peer/PeerMcpClient.ts";

const fail = (message: string) => Effect.fail(new LoomToolError({ message }));

const listed = (machines: ReadonlyArray<PeerLinkName>) =>
  machines.map((machine) => `${machine.label} (${machine.environmentId})`).join(", ");

const LINKED_ENVIRONMENTS_OFF_HERE =
  "Linked environments is off on this machine, so nothing reaches another machine. The human turns it on in Settings → Labs.";

/** The §5.2 sentences an upstream link failure maps to. */
export const linkFailure = {
  /** Only a message or a hand-off can land twice; a question or a search changes nothing there. */
  didNotAnswer: (machine: string, tool: string) =>
    tool === LOOM_LINK_CONSULT_TOOL
      ? `${machine} did not answer, so the question went unanswered. Ask again.`
      : tool === LOOM_LINK_SEARCH_TOOL
        ? `${machine} did not answer, so its threads were not searched.`
        : `${machine} did not answer, so this may not have reached it. Nothing is queued for it; sending again may deliver it twice.`,
  noLongerAccepts: (machine: string) =>
    `${machine} no longer accepts this machine's link. Only the human can link it again, in Settings → Environments.`,
  offThere: (machine: string) =>
    `${machine} has Linked environments turned off, so nothing reaches it.`,
  questionLost: (machine: string) =>
    `${machine} restarted while answering, so the question was lost. Ask again.`,
  olderBuild: (machine: string) =>
    `${machine} answered, but runs a Loom without cross-machine threads; it needs updating before threads here can reach it.`,
};

/**
 * Upstream's wording for each failure, as `PeerMcpClient` and `PeerLinks.resolve` report it only as
 * a code and a sentence. `crossing.test.ts` pins each one, so a rewording fails CI.
 */
const UPSTREAM_TRANSPORT_LOST = new Set([
  PeerMcpClient.transportFailure.sessionNotStarted.message,
  PeerMcpClient.transportFailure.replyLost.message,
]);
const UPSTREAM_NO_LONGER_ACCEPTS = "The linked environment no longer accepts this link.";
const UPSTREAM_OFF_THERE = "The linked environment has Linked environments turned off.";
const UPSTREAM_UNREACHABLE = / did not answer at /;
// A 5xx from the address: a machine shutting down, a tunnel timing out, or a relay whose machine is away.
const UPSTREAM_GATEWAY =
  /^The linked environment's address answered HTTP 5\d\d instead of T3 Code\./;

/**
 * What the agent reads for an upstream failure calling `tool` on `machine`. Any other failure, such
 * as the other machine's own refusal, is named as coming from there.
 */
export const describeLinkFailure = (
  machine: string,
  tool: string,
  failure: Pick<OrchestratorMcpFailure, "code" | "message">,
): string =>
  UPSTREAM_TRANSPORT_LOST.has(failure.message) ||
  UPSTREAM_UNREACHABLE.test(failure.message) ||
  UPSTREAM_GATEWAY.test(failure.message)
    ? linkFailure.didNotAnswer(machine, tool)
    : failure.message.startsWith(UPSTREAM_NO_LONGER_ACCEPTS)
      ? linkFailure.noLongerAccepts(machine)
      : failure.message.startsWith(UPSTREAM_OFF_THERE)
        ? linkFailure.offThere(machine)
        : failure.code === "invalid_request" && failure.message === `Tool '${tool}' not found`
          ? linkFailure.olderBuild(machine)
          : `On ${machine}: ${failure.message}`;

/** The one link of `machines` that `ref` names: its environment id exactly, else its label in any case. */
const named = (machines: ReadonlyArray<PeerLinkName>, ref: string) => {
  const byId = machines.find((machine) => machine.environmentId === ref);
  if (byId !== undefined) return [byId];
  return machines.filter((machine) => machine.label.toLowerCase() === ref.trim().toLowerCase());
};

/** The link `ref` names, if Linked environments is on and exactly one does; never fails. */
export const machineNamed = Effect.fn("LoomLink.machineNamed")(function* (ref: string) {
  const links = yield* PeerLinks.PeerLinks;
  if (!(yield* links.enabled)) return Option.none<PeerLinkName>();
  const machines = yield* links.names.pipe(Effect.orElseSucceed(() => []));
  const matches = named(machines, ref);
  return matches.length === 1 ? Option.some(matches[0]!) : Option.none<PeerLinkName>();
});

/** The unexpired link `ref` names: its environment id exactly, else its label in any case. */
export const findMachine = Effect.fn("LoomLink.findMachine")(function* (ref: string) {
  const links = yield* PeerLinks.PeerLinks;
  if (!(yield* links.enabled)) return yield* fail(LINKED_ENVIRONMENTS_OFF_HERE);
  const machines = yield* links.names.pipe(
    Effect.mapError((error) => new LoomToolError({ message: error.message })),
  );
  if (machines.length === 0)
    return yield* fail(
      "This machine has no linked machines. Only the human links one, in Settings → Environments.",
    );
  const matches = named(machines, ref);
  if (matches.length === 1) return matches[0]!;
  return yield* fail(
    matches.length === 0
      ? `No linked machine is called "${ref}". Linked machines: ${listed(machines)}. Only the human links a machine, in Settings → Environments.`
      : `Two linked machines are called "${ref}": ${listed(matches)}. Pass the environment id.`,
  );
});

/**
 * Calls the hidden `tool` on the machine `ref` names, for `caller`: its modes cap what the other
 * machine does, and its thread is named there as the sender.
 */
export const callLinked = Effect.fn("LoomLink.call")(function* <A>(
  caller: WorkstreamCaller,
  ref: string,
  tool: string,
  args: Record<string, unknown>,
  success: Schema.Decoder<A>,
) {
  const machine = yield* findMachine(ref);
  const shell = yield* requireShell(caller.threadId);
  yield* Effect.mapError(
    assertNotLinked({ scope: caller.scope, caller: shell }, "use this environment's links"),
    (error: OrchestratorMcpFailure) => new LoomToolError({ message: error.message }),
  );
  const result = yield* (yield* PeerMcpClient.PeerMcpClient)
    .call({
      environmentId: machine.environmentId,
      tool,
      arguments: args,
      limits: { runtimeMode: shell.runtimeMode, interactionMode: shell.interactionMode },
      sender: { environmentId: caller.scope.environmentId, threadId: shell.id, title: shell.title },
      success,
    })
    .pipe(
      Effect.mapError(
        (failure) =>
          new LoomToolError({ message: describeLinkFailure(machine.label, tool, failure) }),
      ),
    );
  return { machine, result };
});
