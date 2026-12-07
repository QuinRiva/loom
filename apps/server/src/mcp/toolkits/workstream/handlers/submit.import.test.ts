// @effect-diagnostics nodeBuiltinImport:off - Plain Node must do the importing; see below.
// `submit.ts` must load before the dispatcher: the `rails.ts` ⇄ `WorkstreamDispatcher.ts` cycle
// throws a TDZ error when entered from outside. Vitest's module runner tolerates such cycles, so
// this imports it in a Node subprocess.
import * as NodeChildProcess from "node:child_process";

import { assert, it } from "@effect/vitest";

it("submit.ts loads first in a fresh Node module graph", () => {
  const url = new URL("./submit.ts", import.meta.url).href;
  const { status, stderr } = NodeChildProcess.spawnSync(
    process.execPath,
    ["--input-type=module", "-e", `await import(${JSON.stringify(url)})`],
    { encoding: "utf8" },
  );
  assert.deepStrictEqual({ status, stderr }, { status: 0, stderr: "" });
});
