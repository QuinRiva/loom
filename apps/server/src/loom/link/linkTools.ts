/**
 * The receiving half of a crossing (plans/cross-environment-threads/plan.mdx §2): Loom's hidden
 * `loom_link_*` tools, only for another Loom server's full-access link, taking and returning JSON
 * typed in `loomLink.loom.ts`. A refusal's message is passed on to the calling machine's agent.
 */
import { GoalId } from "@t3tools/contracts/baseSchemas";
import {
  LOOM_LINK_CONSULT_TOOL,
  LOOM_LINK_HANDOFF_TOOL,
  LOOM_LINK_NOTIFY_TOOL,
  LOOM_LINK_SEARCH_TOOL,
  LoomLinkConsultInput,
  LoomLinkConsultResult,
  LoomLinkHandoffInput,
  LoomLinkHandoffResult,
  LoomLinkNotifyInput,
  LoomLinkNotifyResult,
  LoomLinkSearchInput,
  LoomLinkSearchResult,
} from "@t3tools/contracts/loomLink.loom";
import { PI_DEFAULT_MODEL } from "@t3tools/contracts/model";
import type { OrchestrationV2ThreadShell } from "@t3tools/contracts/orchestrationV2";
import type { Project } from "@t3tools/contracts/project";
import { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import { resolveProjectSettings } from "@t3tools/shared/projectSettings";
import { resolveNewThreadModelSelection } from "@t3tools/shared/usageLimits";
import * as Context from "effect/Context";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Schema from "effect/Schema";

import * as McpInvocationContext from "../../mcp/McpInvocationContext.ts";
import { jsonSchemaOf, LoomToolError } from "../../mcp/toolkits/workstream/defs.ts";
import {
  createdUuid,
  stableCommandId,
  stableThreadId,
} from "../../mcp/toolkits/workstream/idempotency.ts";
import { consultSource } from "../../mcp/toolkits/workstream/handlers/consult.ts";
import {
  notifyDeliveryCommand,
  notifyDisposition,
  notifyRefusal,
} from "../../mcp/toolkits/workstream/handlers/notify.ts";
import {
  asToolError,
  committed,
  dispatch,
  fail,
} from "../../mcp/toolkits/workstream/handlers/shared.ts";
import { searchThreadRows } from "../../mcp/toolkits/workstream/handlers/threadSearch.ts";
import {
  composeLinkedHandoffFooter,
  composeNotifyFramedText,
  describeSender,
  relationshipLabel,
} from "../../mcp/toolkits/workstream/render.ts";
import * as PeerLinks from "../../peer/PeerLinks.ts";
import * as ProjectService from "../../project/ProjectService.ts";
import * as ProviderRegistry from "../../provider/ProviderRegistry.ts";
import * as ServerSettings from "../../serverSettings.ts";
import { handOffRoot } from "../handoff/handedOffRoot.ts";
import { resolveThread } from "../workstream/threadResolve.ts";
import { LoomLinkConsults } from "./consultRegistry.ts";

/** `McpSchema.EnabledWhen` for the hidden tools: listed and callable only in a link session. */
export const linkSessionOnly = () => {
  const fiber = Fiber.getCurrent();
  const scope =
    fiber && Context.getOrUndefined(fiber.context, McpInvocationContext.McpInvocationContext);
  return scope?.thread === undefined && scope?.client?.linked === true;
};

/**
 * What this machine calls the machine a link caller is on: the name of its own link back to the
 * sending machine, so the name an agent here reads is one its tools accept, else the session's label
 * (and then there is no link back to reply over).
 */
const callerMachine = Effect.fn("LoomLink.callerMachine")(function* (
  client: McpInvocationContext.McpClientCaller,
) {
  const sender = client.senderThread?.environmentId;
  const back = (yield* (yield* PeerLinks.PeerLinks).names.pipe(
    Effect.orElseSucceed(() => []),
  )).find((link) => link.environmentId === sender);
  return {
    machine:
      back?.label ??
      (client.label.startsWith(PeerLinks.LINK_CLIENT_NAME_PREFIX)
        ? client.label.slice(PeerLinks.LINK_CLIENT_NAME_PREFIX.length)
        : client.label),
    linkedBack: back !== undefined,
  };
});

/**
 * The guard every hidden tool shares: a link session, made with full access, naming the thread
 * it calls for unless the tool needs none (search).
 */
export const requireLinkCaller = Effect.fn("LoomLink.requireLinkCaller")(function* (
  needsSender: boolean,
) {
  const scope = yield* McpInvocationContext.McpInvocationContext;
  const client = scope.client;
  if (scope.thread !== undefined || client?.linked !== true)
    return yield* new LoomToolError({
      message: "Only another Loom environment reaches this tool, over its link to this one.",
    });
  if (client.access !== "full-access")
    return yield* new LoomToolError({
      message: `The link from ${(yield* callerMachine(client)).machine} has ${client.access} access; threads on another machine reach threads here only over a full-access link. The human can link again with full access.`,
    });
  if (needsSender && client.senderThread === undefined)
    return yield* new LoomToolError({
      message: "The linked call names no sending thread, so it cannot be attributed.",
    });
  return client;
});

/** An ambiguous name's candidates, without their worktrees: paths on this machine. */
const linkCandidates = (shells: ReadonlyArray<OrchestrationV2ThreadShell>) =>
  shells.map((shell) => ({
    threadId: shell.id,
    title: shell.title,
    role: shell.workstream?.role ?? null,
    status: shell.workstream?.outcome ?? shell.status,
  }));

/**
 * `loom_link_consult`: starts a consult of a thread here for a thread on the calling machine,
 * named to the fork as "«title» (role) on «machine»", then answers its polls and cancel.
 */
const consultForLink = Effect.fn("LoomLink.consult")(function* (
  input: LoomLinkConsultInput,
  client: McpInvocationContext.McpClientCaller,
) {
  const consults = yield* LoomLinkConsults;
  if (input.action !== "start") {
    if (input.consultId === undefined) return yield* fail("consultId is required.");
    if (input.action === "poll") return yield* asToolError(consults.poll(input.consultId));
    yield* consults.cancel(input.consultId);
    return { status: "cancelled" as const };
  }
  const question = input.question?.trim() ?? "";
  if (question.length === 0) return yield* fail("question is required.");
  const resolved = yield* asToolError(resolveThread(input));
  if (resolved.kind === "missing") return yield* fail(resolved.message);
  if (resolved.kind === "candidates")
    return { status: "candidates" as const, candidates: linkCandidates(resolved.shells) };
  const target = resolved.shell;
  const source = yield* consultSource(target);
  const sender = client.senderThread!;
  const consultId = yield* consults.start({
    ...source,
    question,
    asker: `${sender.title} (${input.askerRole ?? "thread"}) on ${(yield* callerMachine(client)).machine}`,
    askerThreadId: sender.threadId,
    targetThreadId: target.id,
  });
  return {
    status: "started" as const,
    consultId,
    targetThreadId: target.id,
    targetTitle: target.title || target.id,
  };
});

/**
 * `loom_link_notify`: one message to a thread here from a thread on the calling machine, refused as
 * locally, framed with the machine its reply goes to, and attributed by `linkedSender`. The command
 * id derives from the sender's record id, so a retried call lands once.
 */
const notifyForLink = Effect.fn("LoomLink.notify")(function* (
  input: LoomLinkNotifyInput,
  client: McpInvocationContext.McpClientCaller,
) {
  const resolved = yield* asToolError(resolveThread(input));
  if (resolved.kind === "missing") return yield* fail(resolved.message);
  if (resolved.kind === "candidates")
    return { status: "candidates" as const, candidates: linkCandidates(resolved.shells) };
  const target = resolved.shell;
  if (input.cappedThreadIds?.includes(target.id))
    return { status: "capped" as const, targetThreadId: target.id };
  const refusal = yield* notifyRefusal(target);
  if (refusal !== undefined) return yield* fail(refusal);
  const sender = client.senderThread!;
  const senderTitle = sender.title || sender.threadId;
  const from = yield* callerMachine(client);
  const framedMessage = composeNotifyFramedText(
    describeSender({
      title: senderTitle,
      role: input.senderRole,
      threadId: sender.threadId,
      relationship: relationshipLabel({
        senderThreadId: sender.threadId,
        senderParentThreadId: null,
        targetThreadId: target.id,
        targetParentThreadId: null,
      }),
    }),
    sender.threadId,
    input.message,
    from,
  );
  const delivered = yield* dispatch(
    notifyDeliveryCommand({
      recordId: input.recordId,
      senderThreadId: sender.threadId,
      senderTitle,
      targetThreadId: target.id,
      framedMessage,
      linked: { environmentId: sender.environmentId, machine: from.machine },
    }),
  );
  return {
    status: "sent" as const,
    targetThreadId: target.id,
    targetTitle: target.title || target.id,
    framedMessage,
    disposition: notifyDisposition(committed(delivered, "run.created")),
  };
});

/** Every active project here, each with its repository identity resolved. */
const activeProjects = Effect.fn("LoomLink.activeProjects")(function* () {
  const projects = yield* ProjectService.ProjectService;
  const all: Array<Project> = [];
  for (let cursor: number | null = 0; cursor !== null;) {
    const page: Effect.Success<ReturnType<typeof projects.listPage>> = yield* asToolError(
      projects.listPage({ cursor, limit: 100 }),
    );
    all.push(...page.projects);
    cursor = page.nextCursor;
  }
  return all;
});

/**
 * The model a thread started by hand in `project` gets: the project's default, else the server's,
 * else Loom's Pi default.
 */
const handStartedModel = Effect.fn("LoomLink.handStartedModel")(function* (project: Project) {
  const settings = resolveProjectSettings(
    yield* asToolError(Effect.flatMap(ServerSettings.ServerSettingsService, (s) => s.getSettings)),
    project.id,
    project,
  ).settings;
  return (
    resolveNewThreadModelSelection({
      defaultSelection: settings.defaultModelSelection,
      fallbackSelection: settings.fallbackModelSelection,
      providers: yield* Effect.flatMap(
        ProviderRegistry.ProviderRegistry,
        (registry) => registry.getProviders,
      ),
      settings,
      projectId: project.id,
      now: DateTime.toEpochMillis(yield* DateTime.now),
    }).selection ?? { instanceId: ProviderInstanceId.make("pi"), model: PI_DEFAULT_MODEL }
  );
});

/**
 * `loom_link_handoff`: a new goal and root here for a thread on the calling machine, on this
 * machine's model for the project, at the sender's modes capped by the link. Ids derive from the
 * sending thread and its request key, so a retry returns the same thread.
 */
const handoffForLink = Effect.fn("LoomLink.handoff")(function* (
  input: LoomLinkHandoffInput,
  client: McpInvocationContext.McpClientCaller,
) {
  const [title, brief, description] = [input.title, input.brief, input.description].map((text) =>
    text.trim(),
  );
  if (!title) return yield* fail("title is required.");
  if (!brief) return yield* fail("brief is required.");
  if (!description) return yield* fail("description is required.");
  const active = yield* activeProjects();
  const ref = input.project?.trim().toLowerCase();
  const matches = active.filter((project) =>
    ref !== undefined
      ? project.id === input.project?.trim() || project.title.toLowerCase() === ref
      : input.repositoryKey !== undefined &&
        project.repositoryIdentity?.canonicalKey === input.repositoryKey,
  );
  if (matches.length !== 1)
    return {
      outcome: "no-project" as const,
      ambiguous: matches.length > 1,
      projects: active.map((project) => project.title),
    };
  const project = matches[0]!;
  const sender = client.senderThread!;
  const from = yield* callerMachine(client);
  const senderTitle = sender.title || sender.threadId;
  const ids = { scope: { requestNamespace: `link:${sender.environmentId}/${sender.threadId}` } };
  const key = input.clientRequestId;
  const goalId = GoalId.make(`goal:${yield* createdUuid(ids, key, "goal_handoff")}`);
  const threadId = stableThreadId(ids, key, "goal_handoff");
  const handedOff = yield* handOffRoot({
    project,
    goalId,
    threadId,
    commandId: (step) => stableCommandId(ids, key, `goal_handoff:${step}`),
    title,
    description,
    brief,
    text: `${brief}\n\n${composeLinkedHandoffFooter({ senderTitle, senderThreadId: sender.threadId, ...from })}`,
    duplicateCheck: input.notDuplicateOf?.length
      ? null
      : { callerThreadId: sender.threadId, exclude: [] },
    modes: {
      modelSelection: yield* handStartedModel(project),
      ...McpInvocationContext.clientModeCeiling(client),
    },
    sender: { linkedSender: sender },
    linked: {
      linkOrigin: { sessionId: client.sessionId, label: client.label, access: client.access },
      origin: {
        environmentId: sender.environmentId,
        label: from.machine,
        threadId: sender.threadId,
        title: senderTitle,
      },
    },
  });
  return handedOff.outcome === "duplicates"
    ? handedOff
    : {
        outcome: "handed-off" as const,
        goalId,
        threadId,
        title,
        projectTitle: project.title,
      };
});

interface LinkToolSpec<A, IE, B, OE, R> {
  readonly name: string;
  readonly description: string;
  readonly input: Schema.Codec<A, IE>;
  readonly output: Schema.Codec<B, OE>;
  readonly needsSender: boolean;
  readonly handle: (
    input: A,
    client: McpInvocationContext.McpClientCaller,
  ) => Effect.Effect<B, LoomToolError, R>;
}

/** A hidden tool as `registration.ts` serves it: guarded JSON in, JSON text out. */
const linkTool = <A, IE, B, OE, R>(spec: LinkToolSpec<A, IE, B, OE, R>) => {
  const decode = Schema.decodeUnknownEffect(spec.input);
  const encode = Schema.encodeEffect(Schema.fromJsonString(spec.output));
  return {
    name: spec.name,
    description: spec.description,
    inputSchema: jsonSchemaOf(spec.input),
    handle: Effect.fn("LoomLink.handle")(function* (payload: unknown) {
      const client = yield* requireLinkCaller(spec.needsSender);
      const input = yield* decode(payload ?? {}, { onExcessProperty: "error" }).pipe(
        Effect.mapError(
          (error) =>
            new LoomToolError({ message: `Invalid ${spec.name} parameters: ${error.message}` }),
        ),
      );
      return yield* encode(yield* spec.handle(input, client)).pipe(
        Effect.mapError((error) => new LoomToolError({ message: error.message })),
      );
    }),
  };
};

export const LINK_TOOLS = [
  linkTool({
    name: LOOM_LINK_SEARCH_TOOL,
    description: "Searches this environment's threads for a linked Loom environment.",
    input: LoomLinkSearchInput,
    output: LoomLinkSearchResult,
    needsSender: false,
    handle: (input) =>
      searchThreadRows(input).pipe(
        Effect.map((rows) => ({
          rows: rows.map(({ match, goalTitle }) => ({ match, goalTitle })),
        })),
      ),
  }),
  linkTool({
    name: LOOM_LINK_CONSULT_TOOL,
    description:
      "Asks one of this environment's threads a read-only question for a thread on a linked Loom environment: start, then poll until answered, or cancel.",
    input: LoomLinkConsultInput,
    output: LoomLinkConsultResult,
    needsSender: true,
    handle: consultForLink,
  }),
  linkTool({
    name: LOOM_LINK_NOTIFY_TOOL,
    description:
      "Sends one of this environment's threads a message from a thread on a linked Loom environment.",
    input: LoomLinkNotifyInput,
    output: LoomLinkNotifyResult,
    needsSender: true,
    handle: notifyForLink,
  }),
  linkTool({
    name: LOOM_LINK_HANDOFF_TOOL,
    description:
      "Hands off a new goal to this environment for a thread on a linked Loom environment: a new root in a fresh worktree, started on the brief.",
    input: LoomLinkHandoffInput,
    output: LoomLinkHandoffResult,
    needsSender: true,
    handle: handoffForLink,
  }),
];

/** The hidden tools' names, which `families.ts`'s `LINK_ONLY` lists. */
export const LINK_TOOL_NAMES = LINK_TOOLS.map((tool) => tool.name);
