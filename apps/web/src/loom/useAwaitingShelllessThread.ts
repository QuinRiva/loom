import { useAtomValue } from "@effect/atom-react";
import { shelllessThreadState } from "@t3tools/client-runtime/state/loom/shelllessThreads";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as Atom from "effect/reactivity/Atom";
import { useEffect } from "react";

import { appAtomRegistry } from "../rpc/atomRegistry";
import { shelllessThreads } from "../state/threads";

const NO_SHELL_ATOM = Atom.make(AsyncResult.initial<{ readonly thread: null }>()).pipe(
  Atom.withLabel("web-shellless-thread:none"),
);

/**
 * An archived root opened from search has no shell on the stream: once the snapshot is
 * authoritative and still lacks it, fetch that one shell (state/loom/shelllessThreads).
 * True while the answer is outstanding; a missing thread answers null and the route bounces.
 */
export function useAwaitingShelllessThread(
  ref: ScopedThreadRef | null,
  input: { readonly shellExists: boolean; readonly bootstrapComplete: boolean },
): boolean {
  const wanted = ref !== null && !input.shellExists && input.bootstrapComplete ? ref : null;
  const result = useAtomValue(wanted === null ? NO_SHELL_ATOM : shelllessThreads.shellAtom(wanted));
  const environmentId = wanted?.environmentId ?? null;
  const threadId = wanted?.threadId ?? null;
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- records the opened shell-less thread in the atom registry so its subscription starts
  useEffect(() => {
    if (environmentId === null || threadId === null) return;
    appAtomRegistry.update(shelllessThreads.openedAtom(environmentId), (opened) =>
      opened.has(threadId) ? opened : new Set([...opened, threadId]),
    );
  }, [environmentId, threadId]);
  return wanted !== null && shelllessThreadState(result) !== "missing";
}
