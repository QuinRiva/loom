/**
 * The Pi adapter's wire to the `mcp-apps` part of Loom's pi extension: a `prompt` of
 * `/loom-mcp-app <payload>`, answered by a `setStatus` on the `loom-mcp-app` key. Payloads are
 * base64url JSON, so a large page does not double under JSON escaping.
 */
export const LOOM_MCP_APP_COMMAND = "loom-mcp-app";
export const LOOM_MCP_APP_STATUS_KEY = "loom-mcp-app";
export const LOOM_MCP_APP_DETAILS_KEY = "loomMcpApp";

/**
 * `listTools`: the server's full catalogue, panel-only tools and `_meta` included. `callTool` and
 * `readResource`: the server's raw `tools/call` or `resources/read` result.
 */
export type LoomMcpAppRequest =
  | { readonly id: string; readonly op: "listTools"; readonly server: string }
  | {
      readonly id: string;
      readonly op: "callTool";
      readonly server: string;
      readonly tool: string;
      readonly arguments?: Record<string, unknown>;
    }
  | {
      readonly id: string;
      readonly op: "readResource";
      readonly server: string;
      readonly uri: string;
    };

export type LoomMcpAppReply =
  | { readonly id: string; readonly ok: true; readonly result: unknown }
  | { readonly id: string; readonly ok: false; readonly error: string };

/** `details.loomMcpApp` on a panel tool's result; `resultMeta` is left out over 64 KB. */
export interface LoomMcpAppMark {
  readonly resourceUri: string;
  readonly resultMeta?: Record<string, unknown>;
}

const encodeLoomMcpAppPayload = (value: unknown): string =>
  Buffer.from(JSON.stringify(value), "utf8").toString("base64url");

export const decodeLoomMcpAppPayload = (payload: string): unknown =>
  JSON.parse(Buffer.from(payload.trim(), "base64url").toString("utf8"));

/** The `prompt` message that carries a request. */
export const loomMcpAppPrompt = (request: LoomMcpAppRequest): string =>
  `/${LOOM_MCP_APP_COMMAND} ${encodeLoomMcpAppPayload(request)}`;
