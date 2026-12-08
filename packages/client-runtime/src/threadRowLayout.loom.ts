/**
 * loom: the two workstream pills as items of the upstream row editor (#635). They are not in the
 * upstream default layout lists: placeLoomRowItems puts each one a layout does not hold yet
 * directly after the title. That is their default place and how a saved layout takes them in.
 */
import { msg } from "gt-i18n";

import type { SidebarRowToken } from "./threadRowLayout.ts";

// Ids are stored in client settings, so never rename one.
export const LOOM_SIDEBAR_ROW_ITEMS = [
  { id: "subThreads", label: msg("Sub-threads") },
  { id: "goalTasks", label: msg("Goal tasks") },
] as const;

export function placeLoomRowItems(
  layout: Record<"top" | "middle" | "bottom", SidebarRowToken[]>,
  placed: ReadonlySet<string>,
): void {
  const missing = LOOM_SIDEBAR_ROW_ITEMS.filter((item) => !placed.has(item.id));
  const line = (["top", "middle", "bottom"] as const).find((name) =>
    layout[name].some((token) => token.id === "title"),
  );
  if (missing.length === 0 || line === undefined) return;
  layout[line].splice(
    layout[line].findIndex((token) => token.id === "title") + 1,
    0,
    ...missing.map((item) => ({ id: item.id, form: null, key: item.id })),
  );
}
