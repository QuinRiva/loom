/**
 * REST routes beside `/mcp` for Loom's pi extension (session profile, the human-input tools, cache
 * warming, gate keep-alive) on the thread's MCP credential, which must carry `workstream`;
 * `loom-deploy`'s `/loom/deploy/restarting` and `/loom/deploy/switch` on an environment bearer; and
 * the phone app's APK download on a signed link alone.
 */
import {
  AuthEnvironmentMaintainScope,
  AuthOrchestrationOperateScope,
  type AuthEnvironmentScope,
} from "@t3tools/contracts/auth";
import type { ThreadId } from "@t3tools/contracts/baseSchemas";
import { DOCUMENT_QUERY_ROLE, LoomCacheWarming } from "@t3tools/contracts/orchestrationV2.loom";
import { LoomDeployRestartReason } from "@t3tools/contracts/rpc.loom";
import { gateKeepAliveCounterpart } from "@t3tools/shared/workstreamGraph";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as HttpRouter from "effect/http/HttpRouter";
import * as HttpServerRequest from "effect/http/HttpServerRequest";
import * as HttpServerResponse from "effect/http/HttpServerResponse";

import * as EnvironmentAuth from "../../auth/EnvironmentAuth.ts";
import * as ServerConfig from "../../config.ts";
import * as McpSessionRegistry from "../../mcp/McpSessionRegistry.ts";
import {
  isReadOnlyCaller,
  type WorkstreamCaller,
} from "../../mcp/toolkits/workstream/authorisation.ts";
import {
  ENGAGED_CHILD_TOOLS,
  HUMAN_INPUT,
  LINKED_REPLY_TOOLS,
  withheldFrom,
} from "../../mcp/toolkits/workstream/families.ts";
import { OrchestratorV2 } from "../../orchestration-v2/Orchestrator.ts";
import { isContinueLaunch } from "../../orchestration-v2/Orchestrator.loom.ts";
import type { LoomSessionProfile } from "../../provider/Drivers/Pi/loomExtension.ts";
import * as LoomDeploy from "../deploy/LoomDeploy.ts";
import { MOBILE_APK_ROUTE } from "../deploy/mobileApp.ts";
import { loomPaths, promptCapturePathsOf } from "../loomPaths.ts";
import { readLaunchIdentity } from "../workstream/launchIdentity.ts";
import { LoomCacheBroadcast } from "../projection/LoomCacheBroadcast.ts";
import { LoomStoreV2 } from "../projection/LoomStore.ts";
import { loadRoleOverlay } from "../prompt/roleOverlay.ts";
import { DOCUMENT_QUERY_CLIENT_LABEL } from "../query/queryPosture.ts";
import {
  ASK_COULD_NOT_PRESENT,
  openAskUserQuestion,
  withdrawAskUserQuestion,
} from "../userInput/askUserQuestion.ts";
import { LoomAskWaiters } from "../userInput/askWaiters.ts";

const LOOM_AGENT_ROUTE_PREFIX = "/loom/agent";
/** One long-poll slice; the extension re-polls until the outcome arrives. */
const LOOM_ASK_POLL_SLICE_MS = 25_000;

const reply = (status: number, message: string) =>
  HttpServerResponse.jsonUnsafe({ message }, { status });

/** Runs `handle` as the credential's thread, or answers 401 / 403. */
const asCaller = Effect.fn("loomAgentRoutes.asCaller")(function* <E, R>(
  handle: (caller: WorkstreamCaller) => Effect.Effect<HttpServerResponse.HttpServerResponse, E, R>,
) {
  const request = yield* HttpServerRequest.HttpServerRequest;
  const authorization = request.headers.authorization ?? "";
  const scope = yield* (yield* McpSessionRegistry.McpSessionRegistry).resolve(
    authorization.startsWith("Bearer ") ? authorization.slice("Bearer ".length).trim() : "",
  );
  if (scope === undefined) return reply(401, "A valid T3 thread credential is required.");
  if (!scope.capabilities.has("workstream"))
    return reply(403, "This credential does not carry the workstream capability.");
  return yield* handle({ scope, threadId: scope.thread.threadId });
});

/** As `asCaller`, but a read-only consult fork (whose thread is the target's) gets 403. */
const asWritingCaller = <E, R>(
  handle: (caller: WorkstreamCaller) => Effect.Effect<HttpServerResponse.HttpServerResponse, E, R>,
) =>
  asCaller((caller) =>
    isReadOnlyCaller(caller.scope)
      ? Effect.succeed(reply(403, "A read-only consult fork cannot do this."))
      : handle(caller),
  );

/** Who reads the thread: whether it is a child, and whether a human has engaged it. */
const readership = Effect.fn("loom.sessionReadership")(function* (threadId: ThreadId) {
  const { thread, messages } = yield* (yield* OrchestratorV2).getThreadRecords(
    threadId,
    ["messages"],
    { messageRoles: ["user"] },
  );
  const workstream = yield* (yield* LoomStoreV2).getWorkstream(threadId);
  return {
    thread,
    workstream,
    // The human's Launch of a goal_continue brief engages them though the words are the agent's.
    humanEngaged: messages.some(
      (message) =>
        message.loom?.humanAuthored === true || isContinueLaunch(message, message.loom, workstream),
    ),
    // A V2 `fork` (a UI fork or side chat) is a root the human drives, not a child.
    hasParent: thread.lineage.relationshipToParent === "subagent",
    // A message or a handed-off brief from a linked machine: the thread may owe it a reply there.
    crossed: messages.some((message) => message.linkedSender !== undefined),
  };
});

/**
 * The thread's profile. `humanEngaged` is seam 14's stamp on any user-role message (or the human's
 * Launch of a staged continuation), never a scheduled fire. An unengaged child loses
 * `mcp__t3-code__ask_user_question`; an engaged one also gets `mcp__t3-code__notify_thread`. A
 * thread that received a crossing from a linked machine gets `LINKED_REPLY_TOOLS`.
 */
export const sessionProfile = Effect.fn("loom.sessionProfile")(function* (
  threadId: ThreadId,
  readOnly = false,
) {
  const own = yield* readership(threadId);
  const { thread, workstream } = own;
  // A query thread declares its author's tools, human input included, or its first request
  // misses the author's warm cache (plan query-threads §2.3); its ask route is refused anyway.
  const author = workstream?.role === DOCUMENT_QUERY_ROLE ? workstream.forkFromThreadId : null;
  const { humanEngaged, hasParent, crossed } =
    author === null ? own : yield* readership(author).pipe(Effect.orElseSucceed(() => own));
  const config = yield* ServerConfig.ServerConfig;
  const promptDebugDir = loomPaths(config).workstreamPromptDebugDir;
  // The prompt-debug part writes with plain fs and swallows every failure, so the directory exists first.
  yield* (yield* FileSystem.FileSystem)
    .makeDirectory(promptDebugDir, { recursive: true })
    .pipe(Effect.ignore);
  // The launched profile; a thread that never launched gets its role's profile as of now.
  const launched = yield* readLaunchIdentity(
    loomPaths(config).workstreamLaunchIdentityDir,
    threadId,
  );
  const activeTools = Option.isSome(launched)
    ? launched.value.tools
    : loadRoleOverlay({
        role: workstream?.role ?? null,
        projectRoot: thread.worktreePath ?? process.cwd(),
      }).tools;
  const engaged = !hasParent
    ? activeTools
    : humanEngaged
      ? [...new Set([...activeTools, ...ENGAGED_CHILD_TOOLS])]
      : activeTools.filter((name) => !HUMAN_INPUT.includes(name as never));
  return {
    activeTools: crossed ? [...new Set([...engaged, ...LINKED_REPLY_TOOLS])] : engaged,
    humanEngaged,
    hasParent,
    denyList: withheldFrom(activeTools),
    // V1 captured every pi thread's prompt; there is no setting to gate it.
    // A consult fork answers as the target, so it must not overwrite the target's capture.
    promptDebugPath: readOnly ? null : promptCapturePathsOf(config, threadId).latest,
  } satisfies LoomSessionProfile;
});

const profileRoute = HttpRouter.route(
  "GET",
  `${LOOM_AGENT_ROUTE_PREFIX}/session-profile`,
  asCaller((caller) =>
    // A consult fork answers as its target; a query thread is its own thread and keeps its capture.
    sessionProfile(
      caller.threadId,
      isReadOnlyCaller(caller.scope) && caller.scope.client?.label !== DOCUMENT_QUERY_CLIENT_LABEL,
    ).pipe(
      Effect.map((profile) => HttpServerResponse.jsonUnsafe(profile)),
      Effect.catch((error) => Effect.succeed(reply(500, error.message))),
    ),
  ),
);

const askRoute = HttpRouter.route(
  "POST",
  `${LOOM_AGENT_ROUTE_PREFIX}/user-input/ask`,
  asWritingCaller((caller) =>
    Effect.gen(function* () {
      const request = yield* HttpServerRequest.HttpServerRequest;
      const body = (yield* request.json.pipe(Effect.orElseSucceed(() => ({})))) as {
        readonly toolCallId?: unknown;
        readonly questions?: unknown;
        readonly blocking?: unknown;
      };
      return HttpServerResponse.jsonUnsafe(yield* openAskUserQuestion(caller, body));
    }).pipe(
      Effect.catchTags({ LoomAskError: (error) => Effect.succeed(reply(409, error.message)) }),
    ),
  ),
);

const withdrawRoute = HttpRouter.route(
  "POST",
  `${LOOM_AGENT_ROUTE_PREFIX}/user-input/withdraw`,
  asWritingCaller((caller) =>
    Effect.gen(function* () {
      const request = yield* HttpServerRequest.HttpServerRequest;
      const body = (yield* request.json.pipe(Effect.orElseSucceed(() => ({})))) as {
        readonly header?: unknown;
        readonly reason?: unknown;
      };
      return HttpServerResponse.jsonUnsafe(yield* withdrawAskUserQuestion(caller, body));
    }).pipe(
      Effect.catchTags({ LoomAskError: (error) => Effect.succeed(reply(409, error.message)) }),
    ),
  ),
);

const waitRoute = HttpRouter.route(
  "GET",
  `${LOOM_AGENT_ROUTE_PREFIX}/user-input/:requestId/wait`,
  asCaller((caller) =>
    Effect.gen(function* () {
      const requestId = (yield* HttpRouter.params).requestId ?? "";
      const outcome = yield* (yield* LoomAskWaiters).wait(
        requestId,
        caller.threadId,
        LOOM_ASK_POLL_SLICE_MS,
      );
      return HttpServerResponse.jsonUnsafe(
        outcome === undefined
          ? { pending: false, rendered: ASK_COULD_NOT_PRESENT }
          : Option.match(outcome, {
              onNone: () => ({ pending: true }),
              onSome: (rendered) => ({ pending: false, rendered }),
            }),
      );
    }),
  ),
);

/** The extension's idle keep-alive plan for the caller's thread: at settle and at each idle decision. */
const cacheWarmingRoute = HttpRouter.route(
  "POST",
  `${LOOM_AGENT_ROUTE_PREFIX}/cache-warming`,
  asWritingCaller((caller) =>
    Effect.gen(function* () {
      const request = yield* HttpServerRequest.HttpServerRequest;
      const { warming } = yield* request.json.pipe(
        Effect.flatMap(
          Schema.decodeUnknownEffect(Schema.Struct({ warming: Schema.NullOr(LoomCacheWarming) })),
        ),
      );
      yield* (yield* LoomCacheBroadcast).update(caller.threadId, { warming });
      return HttpServerResponse.empty({ status: 204 });
    }).pipe(Effect.orElseSucceed(() => reply(400, "Expected { warming }."))),
  ),
);

/**
 * The review-gate counterpart the caller's idle cache is kept warm for, or null. Gate parties
 * are always siblings; the set includes archived rows as the went-quiet rail reads it.
 */
const gateKeepAliveOf = Effect.fn("loom.gateKeepAliveOf")(function* (threadId: ThreadId) {
  const store = yield* LoomStoreV2;
  const row = yield* store.getWorkstream(threadId);
  if (row === null || row.parentThreadId === null) return null;
  const siblings = (yield* store.listChildren(row.parentThreadId, { includeArchived: true })).map(
    (sibling) => ({ ...sibling, id: sibling.threadId }),
  );
  const self = siblings.find((sibling) => sibling.id === threadId);
  return self === undefined ? null : (gateKeepAliveCounterpart(self, siblings)?.id ?? null);
});

const gateKeepAliveRoute = HttpRouter.route(
  "GET",
  `${LOOM_AGENT_ROUTE_PREFIX}/gate-keep-alive`,
  asWritingCaller((caller) =>
    gateKeepAliveOf(caller.threadId).pipe(
      Effect.orElseSucceed(() => null),
      Effect.map((counterpartThreadId) =>
        HttpServerResponse.jsonUnsafe({
          keepAlive: counterpartThreadId !== null,
          counterpartThreadId,
        }),
      ),
    ),
  ),
);

/** `loom-deploy`'s routes: an environment bearer holding `scope`, and a body `fields` decodes. */
const deployRoute = <F extends Schema.Struct.Fields>(
  path: HttpRouter.PathInput,
  scope: AuthEnvironmentScope,
  fields: F,
  handle: (body: Schema.Struct<F>["Type"]) => Effect.Effect<HttpServerResponse.HttpServerResponse>,
) =>
  HttpRouter.route(
    "POST",
    path,
    Effect.gen(function* () {
      const request = yield* HttpServerRequest.HttpServerRequest;
      const session = yield* (yield* EnvironmentAuth.EnvironmentAuth)
        .authenticateHttpRequest(request)
        .pipe(
          Effect.catchIf(EnvironmentAuth.isServerAuthCredentialError, () => Effect.succeed(null)),
        );
      if (session === null) return reply(401, "A valid environment bearer is required.");
      if (!session.scopes.includes(scope)) return reply(403, `This session lacks ${scope}.`);
      const body = yield* request.json.pipe(
        Effect.flatMap(Schema.decodeUnknownEffect(Schema.Struct(fields))),
        Effect.option,
      );
      if (Option.isNone(body)) return reply(400, `Expected { ${Object.keys(fields).join(", ")} }.`);
      return yield* handle(body.value);
    }),
  );

/** `loom-deploy`'s two routes and the APK download; the service is taken at build, where `ServerSelfUpdate` is. */
const deployRoutes = Layer.unwrap(
  Effect.gen(function* () {
    const deploy = yield* LoomDeploy.LoomDeploy;
    return HttpRouter.addAll([
      // `loom-deploy back`, just before it stops the unit: warn every open browser.
      deployRoute(
        "/loom/deploy/restarting",
        AuthOrchestrationOperateScope,
        { releaseId: Schema.String, reason: LoomDeployRestartReason },
        (body) =>
          deploy
            .restarting(body.releaseId, body.reason)
            .pipe(Effect.as(HttpServerResponse.empty({ status: 204 }))),
      ),
      // The engine, with a staged release: hand it to upstream's launcher (plan §4.1).
      deployRoute(
        "/loom/deploy/switch",
        AuthEnvironmentMaintainScope,
        { version: Schema.String },
        (body) =>
          deploy.switchTo(body.version).pipe(
            Effect.map((updateId) => HttpServerResponse.jsonUnsafe({ updateId })),
            Effect.catchTags({
              LoomDeployRefusal: (refusal) =>
                Effect.succeed(
                  HttpServerResponse.jsonUnsafe({ reason: refusal.reason }, { status: 409 }),
                ),
            }),
          ),
      ),
      // The phone's downloader and browser carry no session: the signed token is the credential.
      HttpRouter.route(
        "GET",
        `${MOBILE_APK_ROUTE}/:token/:name`,
        Effect.gen(function* () {
          const file = yield* deploy.mobileApkFile((yield* HttpRouter.params).token ?? "");
          const notFound = HttpServerResponse.text("Not Found", { status: 404 });
          if (Option.isNone(file)) return notFound;
          return yield* HttpServerResponse.file(file.value, {
            contentType: "application/vnd.android.package-archive",
            headers: { "cache-control": "private, no-store, no-transform" },
          }).pipe(Effect.orElseSucceed(() => notFound));
        }),
        // The token is the credential: spans and request logs record it as REDACTED. `"*"` would
        // redact only a `*` wildcard segment, which this path does not have.
        { redactedParams: ["token"] },
      ),
    ]);
  }),
);

export const LoomAgentRoutesLive = Layer.merge(
  HttpRouter.addAll([
    profileRoute,
    askRoute,
    withdrawRoute,
    waitRoute,
    cacheWarmingRoute,
    gateKeepAliveRoute,
  ]),
  deployRoutes,
);
