/**
 * loom: the Usage page spend table's Workstream / Goal / Thread choice, a client-wide preference
 * (tier 2 in docs/architecture/loom-ui-state-tiers.md). The period, sort and open rows are tier 4.
 */
import type { LoomSpendGroupBy } from "@t3tools/contracts/rpc.loom";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { resolveStorage } from "../lib/storage";

interface SpendTableState {
  groupBy: LoomSpendGroupBy;
  setGroupBy: (groupBy: LoomSpendGroupBy) => void;
}

export const useSpendTableStore = create<SpendTableState>()(
  persist(
    (set) => ({
      groupBy: "workstream",
      setGroupBy: (groupBy) => set({ groupBy }),
    }),
    {
      name: "t3code:loom-spend-table:v1",
      storage: createJSONStorage(() =>
        resolveStorage(typeof window !== "undefined" ? window.localStorage : undefined),
      ),
      partialize: (state) => ({ groupBy: state.groupBy }),
    },
  ),
);
