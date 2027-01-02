import type { OrchestrationV2TurnItem } from "@t3tools/contracts/orchestrationV2";

/**
 * loom: a `mcp__t3-code__consult_thread` or `mcp__t3-code__linked_consult_thread` call, which the
 * timeline renders as its own card (`ConsultCardRow.tsx`).
 */
export const isConsultToolItem = (item: OrchestrationV2TurnItem) =>
  item.type === "dynamic_tool" &&
  (item.toolName === "mcp__t3-code__consult_thread" ||
    item.toolName === "mcp__t3-code__linked_consult_thread");
