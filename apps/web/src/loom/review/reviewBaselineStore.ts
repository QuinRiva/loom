// Loom's change-review baseline, beside upstream's `diffPanelStore`, never inside it. Tiers per
// docs/architecture/loom-ui-state-tiers.md; there is no orphan sweep, so `removeThread` is parity.
import { scopedThreadKey } from "@t3tools/client-runtime/environment";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import type { LoomReviewSourceKind } from "@t3tools/contracts/rpc.loom";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { useDiffPanelStore } from "../../diffPanelStore";
import { resolveStorage } from "../../lib/storage";

export type ReviewSourcesChoice = "repo" | "everything";

export const REVIEW_SOURCE_KINDS: Record<
  ReviewSourcesChoice,
  ReadonlyArray<LoomReviewSourceKind>
> = {
  repo: ["repo"],
  everything: ["repo", "nested_repo", "artifact_path"],
};

interface ReviewBaselineState {
  /**
   * Tier 1: `"live"` or a closing message id; null once the user picks an upstream scope (the scope
   * menu's marked line, or the `selectTurn` subscription below). Absent until the thread is first
   * seen with an interval, when "Since your message" is seeded, never overriding a pick.
   */
  intervalIdByThreadKey: Record<string, string | null>;
  /** Tier 2: the Sources toggle, "Everything" by default. */
  sources: ReviewSourcesChoice;
  /** Tier 2: the Files surface as a plain browser, with no change marks or whole-file view. */
  marksOff: boolean;
  /** Session only, never persisted, so a fresh session never opens on a filtered tree. */
  changedOnly: boolean;
  /** Tier 2: split by default, separate from the Diff panel's layout (unified by default). */
  fileChangeLayout: "split" | "unified";
  /** Tier 2: the Diff panel's Authors toggle, on by default. */
  authorshipOff: boolean;
  /**
   * Session only, per reviewing thread: the author filter the diff is narrowed to; null is everyone.
   * Absent, a workstream child's panel starts on its own lines (`useLoomAuthorship`).
   */
  authorFilterByThreadKey: Record<string, string | null>;
  selectInterval: (ref: ScopedThreadRef, intervalId: string | null) => void;
  /** Selects the live interval only when the thread has no choice recorded yet. */
  seedLive: (ref: ScopedThreadRef) => void;
  setSources: (sources: ReviewSourcesChoice) => void;
  setMarksOff: (marksOff: boolean) => void;
  setChangedOnly: (changedOnly: boolean) => void;
  setFileChangeLayout: (fileChangeLayout: "split" | "unified") => void;
  setAuthorshipOff: (authorshipOff: boolean) => void;
  setAuthorFilter: (ref: ScopedThreadRef, group: string | null) => void;
  removeThread: (ref: ScopedThreadRef) => void;
}

export const useReviewBaselineStore = create<ReviewBaselineState>()(
  persist(
    (set) => ({
      intervalIdByThreadKey: {},
      sources: "everything",
      marksOff: false,
      changedOnly: false,
      fileChangeLayout: "split",
      authorshipOff: false,
      authorFilterByThreadKey: {},
      selectInterval: (ref, intervalId) =>
        set((state) => ({
          intervalIdByThreadKey: {
            ...state.intervalIdByThreadKey,
            [scopedThreadKey(ref)]: intervalId,
          },
        })),
      seedLive: (ref) =>
        set((state) =>
          scopedThreadKey(ref) in state.intervalIdByThreadKey
            ? state
            : {
                intervalIdByThreadKey: {
                  ...state.intervalIdByThreadKey,
                  [scopedThreadKey(ref)]: "live",
                },
              },
        ),
      setSources: (sources) => set({ sources }),
      setMarksOff: (marksOff) => set({ marksOff }),
      setChangedOnly: (changedOnly) => set({ changedOnly }),
      setFileChangeLayout: (fileChangeLayout) => set({ fileChangeLayout }),
      setAuthorshipOff: (authorshipOff) => set({ authorshipOff }),
      setAuthorFilter: (ref, group) =>
        set((state) => ({
          authorFilterByThreadKey: {
            ...state.authorFilterByThreadKey,
            [scopedThreadKey(ref)]: group,
          },
        })),
      removeThread: (ref) =>
        set((state) => {
          const threadKey = scopedThreadKey(ref);
          if (!(threadKey in state.intervalIdByThreadKey)) return state;
          const { [threadKey]: _removed, ...intervalIdByThreadKey } = state.intervalIdByThreadKey;
          return { intervalIdByThreadKey };
        }),
    }),
    {
      name: "t3code:loom-review-baseline:v1",
      version: 1,
      storage: createJSONStorage(() =>
        resolveStorage(typeof window !== "undefined" ? window.localStorage : undefined),
      ),
      partialize: (state) => ({
        intervalIdByThreadKey: state.intervalIdByThreadKey,
        sources: state.sources,
        marksOff: state.marksOff,
        fileChangeLayout: state.fileChangeLayout,
        authorshipOff: state.authorshipOff,
      }),
    },
  ),
);

// Any `selectTurn` records null, also on a thread with no entry yet, so the seed never overrides the
// pick; upstream's "open the panel on Changes" writes do not, so an interval survives a reopen.
useDiffPanelStore.subscribe((state, previous) => {
  // Rehydration replays persisted selections; only a write after it is a user's choice.
  if (!useDiffPanelStore.persist.hasHydrated()) return;
  const cleared = Object.entries(state.byThreadKey).flatMap(([threadKey, selection]) => {
    const before = previous.byThreadKey[threadKey];
    // A `selectTurn` always moves `revealRequestId`; reconciling a turn's id does not.
    const pickedTurn =
      selection.kind === "turn" &&
      (before?.kind !== "turn" || before.revealRequestId !== selection.revealRequestId);
    return pickedTurn && useReviewBaselineStore.getState().intervalIdByThreadKey[threadKey] !== null
      ? [threadKey]
      : [];
  });
  if (cleared.length === 0) return;
  useReviewBaselineStore.setState((baseline) => ({
    intervalIdByThreadKey: {
      ...baseline.intervalIdByThreadKey,
      ...Object.fromEntries(cleared.map((threadKey) => [threadKey, null])),
    },
  }));
});
