// One right-panel width per workstream (plans/right-panel-carry/intent.mdx): every thread reads
// and writes its root's key, so moving inside a workstream never resizes the panel. A workstream
// never sized takes the width of the one shown last, and keeps it from then on.
import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { ThreadId } from "@t3tools/contracts/baseSchemas";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import * as Schema from "effect/Schema";
import { useLayoutEffect, useReducer } from "react";

import { getLocalStorageItem, writeLocalStorageValue } from "../hooks/useLocalStorage";
import { PREVIEW_PANEL_DEFAULT_WIDTH } from "../hooks/usePreviewPanelInlineSize";

/** The width key of the workstream last shown in the right panel. */
const LAST_SHOWN_KEY = "t3code:loom:right-panel-width:last-shown-key";

/** Upstream's per-thread key, taken at the workstream root: a root keeps the width it had. */
export const rightPanelWidthKey = (thread: ScopedThreadRef, rootThreadId: ThreadId) =>
  `t3code:preview-panel-width:${scopedThreadKey(scopeThreadRef(thread.environmentId, rootThreadId))}`;

/** Unknown: copied between keys as upstream's hook stored it, whatever shape that is. */
const read = (key: string) => {
  try {
    return getLocalStorageItem(key, Schema.Unknown);
  } catch {
    return null;
  }
};

/**
 * Saves the width a never-sized workstream opens at (the last workstream's, else upstream's
 * default), before upstream's hook has painted it. From then on the workstream keeps its own,
 * whatever is sized elsewhere. `undefined` is upstream's one shared width (Settings): untouched.
 */
export function useCarriedPanelWidth(storageKey: string | undefined): void {
  const [, rereadWidth] = useReducer((renders: number) => renders + 1, 0);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- seeds localStorage, which upstream's width hook reads
  useLayoutEffect(() => {
    if (storageKey === undefined) return;
    if (read(storageKey) === null) {
      const lastShownKey = read(LAST_SHOWN_KEY);
      const width = typeof lastShownKey === "string" ? read(lastShownKey) : null;
      const opening = width ?? PREVIEW_PANEL_DEFAULT_WIDTH;
      writeLocalStorageValue(storageKey, opening, null, Schema.Unknown, { keepRejected: true });
      // The hook subscribes to a new key only after paint, so this render is what reads it in time.
      rereadWidth();
    }
    writeLocalStorageValue(LAST_SHOWN_KEY, storageKey, null, Schema.Unknown);
  }, [storageKey]);
}
