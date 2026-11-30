// Dev-only pi extension (`pi -e <this file>`) registering the `mcp-app-probe` server beside it.
// PROBE_EXPOSURE picks its tools' exposure (default `deferred`); PROBE_STATE_FILE passes through.
import type { ExtensionAPI, McpExposure } from "@earendil-works/pi-coding-agent";

export default function registerMcpAppProbe(pi: ExtensionAPI) {
  pi.registerMcpServer("mcp-app-probe", {
    command: process.execPath,
    args: [new URL("server.mjs", import.meta.url).pathname],
    exposure: (process.env.PROBE_EXPOSURE as McpExposure | undefined) ?? "deferred",
  });
}
