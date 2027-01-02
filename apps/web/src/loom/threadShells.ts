// loom: every thread shell, live, tag-hidden included: a hidden thread still gates its workstream (DL-4026).
import { useAtomValue } from "@effect/atom-react";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";
import * as Atom from "effect/reactivity/Atom";

import { environmentThreadShells } from "../state/threads";

const NO_THREAD_SHELLS = Atom.make<ReadonlyArray<EnvironmentThreadShell>>(Object.freeze([]));

export function useThreadShells(enabled = true): ReadonlyArray<EnvironmentThreadShell> {
  return useAtomValue(enabled ? environmentThreadShells.threadShellsAtom : NO_THREAD_SHELLS);
}
