// oxlint-disable effecttsgo/node-builtin-import -- runs real shells over real checkout trees.
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import { makePiRpcConnection } from "@t3tools/provider-pi/server/rpc";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";

import { materializeCheckoutTools } from "./checkoutTools.ts";

/** A checkout whose tools print its name and their arguments. */
const install = (root: string, checkout: string, tools: ReadonlyArray<string>) => {
  const bin = NodePath.join(root, checkout, "node_modules", ".bin");
  NodeFS.mkdirSync(bin, { recursive: true });
  for (const tool of tools)
    NodeFS.writeFileSync(NodePath.join(bin, tool), `#!/bin/sh\necho "${checkout} ${tool} $*"\n`, {
      mode: 0o755,
    });
};

it.effect("a shell started in one checkout runs the tools of the checkout it moves to", () =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const root = yield* fs.realPath(yield* fs.makeTempDirectoryScoped({ prefix: "loom-tools-" }));
    install(root, "a", ["vp", "vpr", "vpx", "only-in-a"]);
    install(root, "b", ["vp", "vpr", "vpx"]);
    install(root, "release", ["vp", "vpr", "vpx"]);
    NodeFS.mkdirSync(NodePath.join(root, "b/packages/deep"), { recursive: true });
    NodeFS.mkdirSync(NodePath.join(root, "bare"));
    const shimDir = yield* materializeCheckoutTools(NodePath.join(root, "shims"));

    // The agent's shell inherits what its pi process is spawned with, so a shell stands in for pi.
    const agentShell = Effect.fn(function* (script: string) {
      const output = NodePath.join(root, "output");
      const pi = yield* makePiRpcConnection({
        command: "/bin/sh",
        args: ["-c", `{ ${script}; } > "${output}" 2>&1`],
        cwd: NodePath.join(root, "a"),
        env: { PATH: `${root}/release/node_modules/.bin:/usr/bin:/bin` },
        loomPathPrepend: shimDir,
      });
      yield* pi.exited;
      return NodeFS.readFileSync(output, "utf8").trim().split("\n");
    }, Effect.scoped);

    // At home it is the worktree's own, never the server's; a tool with no shim still resolves.
    assert.deepEqual(yield* agentShell("vp test run x; only-in-a"), [
      "a vp test run x",
      "a only-in-a",
    ]);
    assert.deepEqual(yield* agentShell("cd ../b && vp test run 'x y' && vpr test && vpx z"), [
      "b vp test run x y",
      "b vpr test",
      "b vpx z",
    ]);
    assert.deepEqual(yield* agentShell("cd ../b/packages/deep && vp check"), ["b vp check"]);
    assert.deepEqual(yield* agentShell("vp -C ../b test"), ["b vp -C ../b test"]);

    // With no install there, the starting checkout's still runs (`vp install` needs it), and says so.
    // `--version`, not `install`: under a TMPDIR inside a real checkout this reaches a real vp.
    const [notice, ran] = yield* agentShell("cd ../bare && vp --version");
    assert.include(notice, `${root}/bare has no vp of its own`);
    assert.include(notice, "run `vp install` there first");
    assert.equal(ran, "a vp --version");
  }).pipe(Effect.scoped, Effect.provide(NodeServices.layer)),
);
