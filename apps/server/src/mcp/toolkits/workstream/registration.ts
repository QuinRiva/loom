/**
 * Hand-registers Loom's tools on `/mcp` like upstream's `registerImageTool`, because
 * `McpServer.toolkit` would JSON-stringify results. Text is the contract: rendered markdown, or the
 * error message (`isError` for throw-mode tools); `_meta` carries snippet and guidelines.
 *
 * @module mcp/toolkits/workstream/registration
 */
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as McpSchema from "effect/ai/McpSchema";
import * as McpServer from "effect/ai/McpServer";

import { LINK_TOOLS, linkSessionOnly } from "../../../loom/link/linkTools.ts";
import { DOCUMENT_QUERY_CLIENT_LABEL } from "../../../loom/query/queryPosture.ts";
import * as McpInvocationContext from "../../McpInvocationContext.ts";
import {
  CONSULT_READ_TOOLS,
  DOCUMENT_QUERY_TOOLS,
  isReadOnlyCaller,
  requireWorkstreamCaller,
  workstreamCallersOnly,
  type WorkstreamCaller,
} from "./authorisation.ts";
import { LOOM_TOOL_DEFS, LoomToolError, type LoomToolDef, type LoomToolHandlers } from "./defs.ts";
import { makeLoomToolHandlers } from "./handlers.ts";

/** Each tool's compiled input decoder, built on its first call. */
const inputDecoders = new WeakMap<
  LoomToolDef,
  ReturnType<typeof Schema.decodeEffect<LoomToolDef["input"]>>
>();
const inputDecoder = (def: LoomToolDef) => {
  const decoder = inputDecoders.get(def) ?? Schema.decodeEffect(def.input);
  inputDecoders.set(def, decoder);
  return decoder;
};

const textResult = (text: string, isError: boolean) =>
  new McpSchema.CallToolResult({ isError, content: [{ type: "text", text }] });

/**
 * One call, start to finish: authorise, decode, run, and shape the result. A
 * success is one text block; a failure is its message, `isError` per the
 * tool's error mode.
 */
export const callLoomTool = Effect.fn("registration.callLoomTool")(
  function* (def: LoomToolDef, handlers: LoomToolHandlers, payload: unknown) {
    const caller = yield* requireWorkstreamCaller();
    // A consult fork answers as its target but may only read; a query thread may also consult,
    // retitle itself and promote (both refused before decoding).
    const query = caller.scope.client?.label === DOCUMENT_QUERY_CLIENT_LABEL;
    if (
      isReadOnlyCaller(caller.scope) &&
      !(query ? DOCUMENT_QUERY_TOOLS : CONSULT_READ_TOOLS).has(def.name)
    )
      return yield* new LoomToolError({
        message: query
          ? `This is a read-only query thread: ${def.name} changes workstream state and was refused. The author is the only writer of what is under review; the human promotes an exchange to it as a comment. workstream_list, goal_task_list, consult_thread and set_thread_title still work.`
          : `This is a read-only consult fork of thread ${caller.threadId}: ${def.name} changes workstream state and was refused. Answer from this session's context; workstream_list and goal_task_list still work.`,
      });
    const input = yield* inputDecoder(def)(payload ?? {}, {
      onExcessProperty: "error",
    }).pipe(
      Effect.mapError(
        (error) =>
          new LoomToolError({ message: `Invalid ${def.name} parameters: ${error.message}` }),
      ),
    );
    // One correlation the compiler cannot see: `def.input` decodes `handlers[def.name]`'s input.
    const handle = handlers[def.name] as (
      input: unknown,
      caller: WorkstreamCaller,
    ) => Effect.Effect<string, LoomToolError>;
    return yield* handle(input, caller);
  },
  (effect, def) =>
    effect.pipe(
      Effect.match({
        onSuccess: (rendered) => textResult(rendered, false),
        onFailure: (error) => textResult(error.message, def.errorMode === "throw"),
      }),
    ),
);

const registerLoomToolkit = Effect.fn("LoomToolkit.register")(function* (
  defs: ReadonlyArray<LoomToolDef>,
  handlers: LoomToolHandlers,
) {
  const server = yield* McpServer.McpServer;
  for (const def of defs) {
    yield* server.addTool({
      tool: new McpSchema.Tool({
        name: def.name,
        title: def.label,
        description: def.description,
        inputSchema: def.parameters as McpSchema.Tool["inputSchema"],
        annotations: {
          title: def.label,
          readOnlyHint: def.readOnly,
          destructiveHint: false,
          idempotentHint: def.idempotent,
          openWorldHint: false,
        },
        _meta: {
          "loom/promptSnippet": def.promptSnippet,
          "loom/promptGuidelines": def.promptGuidelines,
        },
      }),
      annotations: Context.make(McpSchema.EnabledWhen, workstreamCallersOnly),
      handle: (payload) =>
        Effect.withFiber((fiber) =>
          callLoomTool(def, handlers, payload).pipe(
            Effect.provideService(
              McpInvocationContext.McpInvocationContext,
              Context.getUnsafe(fiber.context, McpInvocationContext.McpInvocationContext),
            ),
          ),
        ),
    });
  }
});

/** The services every hidden link tool's handler needs, distributed over the tools. */
type LinkToolServices<T> = T extends { readonly handle: (payload: unknown) => infer E }
  ? Effect.Services<E>
  : never;

/** The hidden link tools, each answering only a link session (`linkSessionOnly`). */
export const registerLinkTools = Effect.gen(function* () {
  const server = yield* McpServer.McpServer;
  type Services = LinkToolServices<(typeof LINK_TOOLS)[number]>;
  const context =
    yield* Effect.context<Exclude<Services, McpInvocationContext.McpInvocationContext>>();
  for (const linkTool of LINK_TOOLS) {
    const handle: (payload: unknown) => Effect.Effect<string, LoomToolError, Services> =
      linkTool.handle;
    yield* server.addTool({
      tool: new McpSchema.Tool({
        name: linkTool.name,
        description: linkTool.description,
        inputSchema: linkTool.inputSchema as McpSchema.Tool["inputSchema"],
      }),
      annotations: Context.make(McpSchema.EnabledWhen, linkSessionOnly),
      handle: (payload) =>
        Effect.withFiber((fiber) =>
          handle(payload).pipe(
            Effect.provideContext(context),
            Effect.provideService(
              McpInvocationContext.McpInvocationContext,
              Context.getUnsafe(fiber.context, McpInvocationContext.McpInvocationContext),
            ),
            Effect.match({
              onSuccess: (text) => textResult(text, false),
              onFailure: (error) => textResult(error.message, true),
            }),
          ),
        ),
    });
  }
});

/** Loom's toolkit and its hidden link tools on the MCP server; one marked line in `McpHttpServer.layer`. */
export const LoomToolkitRegistrationLive = Layer.effectDiscard(
  makeLoomToolHandlers.pipe(
    Effect.flatMap((handlers) => registerLoomToolkit(LOOM_TOOL_DEFS, handlers)),
    Effect.andThen(registerLinkTools),
  ),
);
