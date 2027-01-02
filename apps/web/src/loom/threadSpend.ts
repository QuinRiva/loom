/**
 * loom: per-thread spend from the usage ledger (`loom.threadSpend`) and the Cost tab's spend table
 * (`loom.topSpend`). Cost is never a shell field: each surface asks for one thread and the
 * shared batched store coalesces every mounted ask into one RPC per environment, revalidated on its
 * TTL. The workstream total sums the same lookups.
 */
import { useAtomValue } from "@effect/atom-react";
import { executeAtomQuery } from "@t3tools/client-runtime/state/runtime";
import type { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import type {
  LoomSpendProxyTotal,
  LoomSpendRow,
  LoomThreadSpend,
  LoomTopSpendInput,
} from "@t3tools/contracts/rpc.loom";
import * as Option from "effect/Option";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as Atom from "effect/reactivity/Atom";

import { appAtomRegistry } from "../rpc/atomRegistry";
import { environmentPresentations } from "../state/presentation";
import { createBatchedLookupStore } from "./batchedLookupStore";
import { loomCommands } from "./loomGoalState";

/** `null` = the ledger has no rows for the thread (an answer, not a failure). */
const spendStore = createBatchedLookupStore<LoomThreadSpend | null>({
  fetch: async (environmentId, threadIds) => {
    const result = await executeAtomQuery(
      appAtomRegistry,
      loomCommands.threadSpend({
        environmentId,
        input: { threadIds: threadIds as ThreadId[] },
      }),
      // Freshness is the store's job (TTL, coalescing, backoff): bypass the cache.
      { refresh: true, reportDefect: false, reportFailure: false },
    );
    return result._tag === "Success"
      ? new Map(threadIds.map((id) => [id, result.value.spend[id as ThreadId] ?? null]))
      : new Map();
  },
  batchMax: 200,
});

/** One thread's lifetime spend: undefined until answered, null when it has none. */
export function useThreadSpend(
  environmentId: EnvironmentId | null,
  threadId: ThreadId,
): LoomThreadSpend | null | undefined {
  return spendStore.useLookup(environmentId, [threadId])(threadId);
}

/** Each of `threadIds`' lifetime cost (0 until answered or when none), from one batched lookup. */
export function useSpendOf(
  environmentId: EnvironmentId | null,
  threadIds: ReadonlyArray<ThreadId>,
): (threadId: ThreadId) => number {
  const lookup = spendStore.useLookup(environmentId, threadIds);
  return (threadId) => lookup(threadId)?.costUsd ?? 0;
}

/**
 * The summed lifetime cost of `threadIds` (a subtree or a whole workstream),
 * from the same batched lookups the cards make — one RPC for the lot.
 */
export function useTotalSpend(
  environmentId: EnvironmentId | null,
  threadIds: ReadonlyArray<ThreadId>,
): number {
  const costOf = useSpendOf(environmentId, threadIds);
  return threadIds.reduce((sum, threadId) => sum + costOf(threadId), 0);
}

export interface EnvironmentSpendRow extends LoomSpendRow {
  readonly environmentId: EnvironmentId;
}

/** One level of the spend table: the top level, or what is under an opened row. */
export interface SpendLevel {
  readonly rows: ReadonlyArray<EnvironmentSpendRow>;
  readonly rest: { readonly count: number; readonly costUsd: number };
  readonly proxy: LoomSpendProxyTotal | null;
  readonly isPending: boolean;
  readonly failed: boolean;
}

/** Rows shown at each level until the remainder line is clicked. */
export const TOP_ROW_COUNT = 10;

function sumProxies(proxies: ReadonlyArray<LoomSpendProxyTotal>): LoomSpendProxyTotal | null {
  if (proxies.length === 0) return null;
  const behind = proxies.flatMap((proxy) =>
    proxy.behindSince === null ? [] : [proxy.behindSince],
  );
  return {
    costUsd: proxies.reduce((sum, proxy) => sum + proxy.costUsd, 0),
    threadsCostUsd: proxies.reduce((sum, proxy) => sum + proxy.threadsCostUsd, 0),
    untaggedCostUsd: proxies.reduce((sum, proxy) => sum + proxy.untaggedCostUsd, 0),
    unpricedCalls: proxies.reduce((sum, proxy) => sum + proxy.unpricedCalls, 0),
    behindSince: behind.toSorted((left, right) => Date.parse(left) - Date.parse(right))[0] ?? null,
  };
}

/**
 * Each listed environment's answer (every environment when the key lists none), merged: the
 * costliest `limit` rows, the rest summed, proxy figures added.
 */
const spendLevelAtom = Atom.family((key: string) =>
  Atom.make((get): SpendLevel => {
    const { input, environmentIds } = JSON.parse(key) as {
      input: LoomTopSpendInput;
      environmentIds: ReadonlyArray<EnvironmentId> | null;
    };
    const rows: EnvironmentSpendRow[] = [];
    const proxies: LoomSpendProxyTotal[] = [];
    let restCount = 0;
    let restCost = 0;
    let isPending = false;
    let failed = false;
    for (const [environmentId] of get(environmentPresentations.presentationsAtom)) {
      if (environmentIds !== null && !environmentIds.includes(environmentId)) continue;
      const result = get(loomCommands.topSpend({ environmentId, input }));
      if (result.waiting) isPending = true;
      if (result._tag === "Failure") failed = true;
      const answer = Option.getOrNull(AsyncResult.value(result));
      if (answer === null) continue;
      rows.push(...answer.rows.map((row) => ({ ...row, environmentId })));
      restCount += answer.rest.count;
      restCost += answer.rest.costUsd;
      if (answer.proxy !== null) proxies.push(answer.proxy);
    }
    const ranked = rows.toSorted((left, right) => right.costUsd - left.costUsd);
    const overflow = ranked.slice(input.limit);
    return {
      rows: ranked.slice(0, input.limit),
      rest: {
        count: restCount + overflow.length,
        costUsd: restCost + overflow.reduce((sum, row) => sum + row.costUsd, 0),
      },
      proxy: sumProxies(proxies),
      isPending,
      failed,
    };
  }).pipe(Atom.withLabel(`loom-spend-level:${key}`)),
);

/** `environmentIds` null asks every environment. */
export function useSpendLevel(
  input: LoomTopSpendInput,
  environmentIds: ReadonlyArray<EnvironmentId> | null,
): SpendLevel {
  return useAtomValue(
    spendLevelAtom(JSON.stringify({ input, environmentIds: environmentIds?.toSorted() ?? null })),
  );
}
