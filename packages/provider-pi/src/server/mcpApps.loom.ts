/**
 * MCP App panels in Pi threads. The adapter's `mcpApps` ask the `mcp-apps` part of Loom's Pi
 * extension with a `/loom-mcp-app` prompt and take its `setStatus` reply off the RPC stream before
 * the event queue, since capture waits inside the event pump. Also the capture of a panel tool's
 * page and the panel notes a prompt carries.
 */
import type { ThreadId } from "@t3tools/contracts/baseSchemas";
import * as Cause from "effect/Cause";
import * as Deferred from "effect/Deferred";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";

import type * as ProviderAdapter from "@t3tools/provider-core/server/ProviderAdapter";
import { MCP_APP_OUTPUT_KEY } from "@t3tools/shared/mcpApp";

import type { LoomPiAdapterHooksShape } from "./loomAdapterHooks.loom.ts";
import {
  decodeLoomMcpAppPayload,
  LOOM_MCP_APP_COMMAND,
  LOOM_MCP_APP_DETAILS_KEY,
  LOOM_MCP_APP_STATUS_KEY,
  loomMcpAppPrompt,
  type LoomMcpAppReply,
  type LoomMcpAppRequest,
} from "./mcpAppsWire.loom.ts";
import {
  piRecordField,
  piRecordString,
  type PiRpcError,
  type PiRpcRecord,
  type PiRpcTimeoutError,
} from "./rpc.ts";

// Above the extension's own limits: 20 s for a server to list its tools, then its call timeout.
const PROMPT_TIMEOUT_MS = 90_000;
const CAPTURE_TIMEOUT = Duration.seconds(20);

type RequestBody = LoomMcpAppRequest extends infer R
  ? R extends unknown
    ? Omit<R, "id">
    : never
  : never;

export const makePiMcpAppBridge = (deps: {
  readonly request: (
    record: PiRpcRecord,
    timeoutMs: number,
  ) => Effect.Effect<unknown, PiRpcError | PiRpcTimeoutError>;
  /** The live Pi process, which a workspace handoff replaces; each one is checked for the command. */
  readonly connection: () => object;
  readonly protocolError: (detail: string) => ProviderAdapter.ProviderAdapterProtocolError;
  readonly hooks: LoomPiAdapterHooksShape;
}) => {
  const waiting = new Map<string, Deferred.Deferred<LoomMcpAppReply>>();
  const served = new WeakSet<object>();
  let nextId = 0;

  const routeRecord = (record: PiRpcRecord): Effect.Effect<boolean> => {
    if (
      record["type"] !== "extension_ui_request" ||
      record["method"] !== "setStatus" ||
      record["statusKey"] !== LOOM_MCP_APP_STATUS_KEY
    )
      return Effect.succeed(false);
    let decoded: unknown;
    try {
      decoded = decodeLoomMcpAppPayload(piRecordString(record, "statusText") ?? "");
    } catch {
      return Effect.succeed(true);
    }
    const id = piRecordString(decoded, "id");
    const deferred = id === undefined ? undefined : waiting.get(id);
    return deferred === undefined
      ? Effect.succeed(true)
      : Deferred.succeed(deferred, decoded as LoomMcpAppReply).pipe(Effect.as(true));
  };

  const ask = Effect.fn("PiMcpApps.ask")(function* (body: RequestBody) {
    const connection = deps.connection();
    if (!served.has(connection)) {
      // An unknown slash command would reach the model as a message and start a turn.
      const commands = piRecordField(
        yield* deps.request({ type: "get_commands" }, 30_000),
        "commands",
      );
      if (
        !Array.isArray(commands) ||
        !commands.some((command) => piRecordString(command, "name") === LOOM_MCP_APP_COMMAND)
      )
        return yield* deps.protocolError("This Pi session has no Loom MCP Apps command");
      served.add(connection);
    }
    const id = `mcp-app-${nextId++}`;
    const reply = yield* Deferred.make<LoomMcpAppReply>();
    waiting.set(id, reply);
    const response = yield* deps
      .request(
        { type: "prompt", message: loomMcpAppPrompt({ ...body, id } as LoomMcpAppRequest) },
        PROMPT_TIMEOUT_MS,
      )
      .pipe(Effect.ensuring(Effect.sync(() => waiting.delete(id))));
    if (piRecordString(response, "disposition") !== "handled")
      return yield* deps.protocolError("Pi did not run Loom's MCP Apps command");
    // The reply precedes the prompt's response on Pi's stdout, so it is already here.
    const answer = yield* Deferred.poll(reply);
    if (Option.isNone(answer)) return yield* deps.protocolError("Pi sent no MCP App reply");
    const settled = yield* answer.value;
    if (!settled.ok) return yield* deps.protocolError(settled.error);
    return settled.result;
  });

  const malformed = (what: string) => deps.protocolError(`Malformed MCP ${what} from Pi`);
  const asAdapterError = Effect.mapError(
    (error: PiRpcError | PiRpcTimeoutError | ProviderAdapter.ProviderAdapterProtocolError) =>
      error._tag === "ProviderAdapterProtocolError" ? error : deps.protocolError(error.message),
  );

  const readResource = (server: string, uri: string) =>
    ask({ op: "readResource", server, uri }).pipe(
      asAdapterError,
      Effect.flatMap((result) => {
        const contents = piRecordField(result, "contents");
        return Array.isArray(contents)
          ? Effect.succeed({ contents: contents as ReadonlyArray<unknown> })
          : Effect.fail(malformed("resource"));
      }),
    );

  const mcpApps: ProviderAdapter.ProviderAdapterMcpApps = {
    listTools: ({ server }) =>
      ask({ op: "listTools", server }).pipe(
        asAdapterError,
        Effect.flatMap((tools) =>
          Array.isArray(tools) && tools.every((tool) => piRecordString(tool, "name") !== undefined)
            ? Effect.succeed(tools as ReadonlyArray<ProviderAdapter.ProviderAdapterMcpTool>)
            : Effect.fail(malformed("tool list")),
        ),
      ),
    callTool: ({ server, tool, arguments: args }) =>
      ask({ op: "callTool", server, tool, arguments: args }).pipe(
        asAdapterError,
        Effect.flatMap((result) =>
          Array.isArray(piRecordField(result, "content"))
            ? Effect.succeed(result as ProviderAdapter.ProviderAdapterMcpCallToolResult)
            : Effect.fail(malformed("tool result")),
        ),
      ),
    readResource: ({ server, uri }) => readResource(server, uri),
  };

  const capturePage = Effect.fn("PiMcpApps.capture")(
    function* (
      threadId: ThreadId,
      server: string,
      tool: string,
      resourceUri: string,
      result: unknown,
    ) {
      const { contents } = yield* readResource(server, resourceUri);
      const reference = yield* deps.hooks.snapshotMcpApp({
        threadId,
        server,
        tool,
        resourceUri,
        contents,
      });
      if (reference === undefined) return undefined;
      // Pi keeps the server's raw result, less its `_meta`, which the extension's mark carries.
      const raw = piRecordField(result, "structuredContent");
      const content = piRecordField(raw, "content");
      const structuredContent = piRecordField(raw, "structuredContent");
      const meta = piRecordField(
        piRecordField(piRecordField(result, "details"), LOOM_MCP_APP_DETAILS_KEY),
        "resultMeta",
      );
      return {
        [MCP_APP_OUTPUT_KEY]: reference,
        result: {
          content: Array.isArray(content) ? content : [],
          ...(structuredContent === undefined ? {} : { structuredContent }),
          ...(piRecordField(raw, "isError") === true ? { isError: true } : {}),
          ...(meta === undefined ? {} : { _meta: meta }),
        },
      };
    },
    Effect.timeout(CAPTURE_TIMEOUT),
    Effect.catchCauseIf(
      (cause) => !Cause.hasInterruptsOnly(cause),
      (cause) =>
        Effect.logWarning("Failed to capture an MCP app; showing a plain tool row.", {
          cause,
        }).pipe(Effect.as(undefined)),
    ),
  );

  /** A panel tool's output for its item: its page saved, or nothing for a plain row. */
  const capture = (threadId: ThreadId, result: unknown) => {
    const details = piRecordField(result, "details");
    const server = piRecordString(details, "server");
    const tool = piRecordString(details, "tool");
    const resourceUri = piRecordString(
      piRecordField(details, LOOM_MCP_APP_DETAILS_KEY),
      "resourceUri",
    );
    return server === undefined || tool === undefined || resourceUri === undefined
      ? Effect.undefined
      : capturePage(threadId, server, tool, resourceUri, result);
  };

  return { routeRecord, mcpApps, capture };
};

/**
 * Panel notes for Pi's one-string prompt, as `<external_KEY updated_at="…">` blocks ahead of the
 * message, the form Claude sends. Only notes this provider thread has not been sent, and none ahead
 * of a slash command, whose expansion a prefix would stop. `accept` records them once Pi takes the
 * prompt.
 */
export const makePiMcpAppNotes = () => {
  const delivered = new Map<string, Map<string, string>>();
  return (
    providerThreadId: string,
    message: string,
    appContext: ProviderAdapter.ProviderAdapterTurnInput["appContext"],
  ) => {
    const seen = delivered.get(providerThreadId);
    const unsent = message.startsWith("/")
      ? []
      : (appContext ?? []).filter((entry) => seen?.get(entry.key) !== entry.text);
    return {
      message:
        unsent.length === 0
          ? message
          : [
              ...unsent.map(({ key, text, updatedAt }) => {
                const stamp = updatedAt === undefined ? "" : ` updated_at="${updatedAt}"`;
                return `<external_${key}${stamp}>${text}</external_${key}>`;
              }),
              message,
            ].join("\n\n"),
      accept: () => {
        if (unsent.length === 0) return;
        const next = delivered.get(providerThreadId) ?? new Map<string, string>();
        for (const { key, text } of unsent) next.set(key, text);
        delivered.set(providerThreadId, next);
      },
    };
  };
};
