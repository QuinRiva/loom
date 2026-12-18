#!/usr/bin/env node
/** Apply the local pi patches to pi's pre-bundled `bin.pi` (`dist/bundle/cli.js` and its esbuild
 * chunks), which the readable-`dist/` `000N` diffs do not reach, as anchored replacements. Strict:
 * every anchor must match its expected count or nothing is written, so a drifted bump fails loudly.
 * Usage: node infra/pi-patches/patch-bundle.mjs <pi-package-root> [--check] */
import * as NodeChildProcess from "node:child_process";
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";

/** Each patch finds its chunk by a string only that chunk contains (0.99+ splits auth and `main()`),
 * and is made idempotent by a marker only the patched chunk contains; several patches may share a
 * chunk. Headers prepend the fs helpers the minified call sites need, `__loom`-prefixed so they
 * cannot collide with esbuild's mangled bindings. */
const AUTH_HEADER = `
// LOOM PATCH — see infra/pi-patches/README.md (0002 atomic auth write).
import { chmodSync as __loomChmodSync, existsSync as __loomExistsSync, renameSync as __loomRenameSync, statSync as __loomStatSync, unlinkSync as __loomUnlinkSync, writeFileSync as __loomWriteFileSync } from "node:fs";
function __loomWriteAuthAtomic(authPath, next, options) {
  const tmp = \`\${authPath}.tmp-\${process.pid}-\${Date.now()}\`;
  try {
    __loomWriteFileSync(tmp, next, options);
    __loomChmodSync(tmp, __loomExistsSync(authPath) ? __loomStatSync(authPath).mode & 0o777 : 0o600);
    __loomRenameSync(tmp, authPath);
  } catch (error) {
    try {
      if (__loomExistsSync(tmp)) __loomUnlinkSync(tmp);
    } catch {
      // Best-effort cleanup; the original file is still intact.
    }
    throw error;
  }
}
`;

/** A function rather than a constant: the default is an import from pi-ai's chunk, which an
 * esbuild chunk cycle could leave uninitialised while this header runs. */
const IDLE_HORIZON_HEADER = `
// LOOM PATCH — see infra/pi-patches/README.md (0003 idle cache-warming horizon, PI_CACHE_WARMING_IDLE_MAX_MS).
function __loomIdleWarmingMaxMs() {
  return Number(process.env.PI_CACHE_WARMING_IDLE_MAX_MS) || CACHE_WARMING_MAX_IDLE_AGE_MS;
}
`;

const CACHE_CURRENCY_HEADER = `
// LOOM PATCH — see infra/pi-patches/README.md (0004 cache warming survives pi's post-turn message rebuild).
function __loomSameRequestMessage(current, message) {
  return current === message || JSON.stringify({ ...current, timestamp: 0 }) === JSON.stringify({ ...message, timestamp: 0 });
}
`;

/** Edits are [description, matcher, replacement, expected match count]. */
const TARGETS = [
  {
    patch: "0002",
    locator: "AUTH_FILE_WRITE_OPTIONS",
    marker: "__loomWriteAuthAtomic",
    header: AUTH_HEADER,
    edits: [
      [
        "0002 atomic auth.json write (withLock + withLockAsync)",
        /[A-Za-z_$][\w$]*\(this\.authPath,next,AUTH_FILE_WRITE_OPTIONS\)/g,
        "__loomWriteAuthAtomic(this.authPath,next,AUTH_FILE_WRITE_OPTIONS)",
        2,
      ],
    ],
  },
  {
    patch: "0003",
    locator: "idle safety limit reached",
    marker: "__loomIdleWarmingMaxMs",
    header: IDLE_HORIZON_HEADER,
    edits: [
      [
        "0003 idle deadline after the run settles reads the configured horizon",
        /run\.startedAt\+CACHE_WARMING_MAX_IDLE_AGE_MS;/g,
        "run.startedAt+__loomIdleWarmingMaxMs();",
        1,
      ],
      [
        "0003 idle deadline when scheduling a refresh reads the configured horizon",
        /run\.phase==="idle"\?CACHE_WARMING_MAX_IDLE_AGE_MS:/g,
        'run.phase==="idle"?__loomIdleWarmingMaxMs():',
        1,
      ],
      [
        "0003 idle safety-limit reason names the configured horizon",
        /"30-minute idle safety limit reached"/g,
        "`${__loomIdleWarmingMaxMs()/6e4}-minute idle safety limit reached`",
        2,
      ],
    ],
  },
  {
    patch: "0004",
    locator: "cacheContextIsCurrent=",
    marker: "__loomSameRequestMessage",
    header: CACHE_CURRENCY_HEADER,
    edits: [
      [
        "0004 cache warming compares messages by request content, not identity",
        /messages\.every\(\(message,(\w+)\)=>currentMessages\[\1\]===message\)/g,
        "messages.every((message,$1)=>__loomSameRequestMessage(currentMessages[$1],message))",
        1,
      ],
    ],
  },
];

const root = process.argv[2];
const checkOnly = process.argv.includes("--check");
if (!root) {
  console.error("usage: patch-bundle.mjs <pi-package-root> [--check]");
  process.exit(2);
}

const chunkDir = NodePath.join(root, "dist", "bundle", "chunks");
const chunkPaths = NodeFS.readdirSync(chunkDir)
  .filter((name) => name.endsWith(".js"))
  .map((name) => NodePath.join(chunkDir, name));

// Every target is computed before anything is written, so a drifted anchor in
// any leaves the package untouched. Targets may share one chunk.
const pending = new Map();
let unpatched = false;
for (const { patch, locator, marker, header, edits } of TARGETS) {
  const chunks = chunkPaths.filter((path) => NodeFS.readFileSync(path, "utf8").includes(locator));
  if (chunks.length !== 1) {
    console.error(
      `${patch}: expected exactly one bundle chunk containing ${locator}, found ${chunks.length}`,
    );
    process.exit(1);
  }
  const [chunkPath] = chunks;
  let source = pending.get(chunkPath) ?? NodeFS.readFileSync(chunkPath, "utf8");
  if (source.includes(marker)) {
    console.log(`${patch} ${NodePath.basename(chunkPath)}: already patched`);
    continue;
  }
  if (checkOnly) {
    console.error(`${patch} ${NodePath.basename(chunkPath)}: NOT patched`);
    unpatched = true;
    continue;
  }
  for (const [description, matcher, replacement, expected] of edits) {
    const count = source.match(matcher)?.length ?? 0;
    if (count !== expected) {
      console.error(
        `${description}: expected ${expected} match(es), found ${count} — pi's bundle drifted, re-derive.`,
      );
      process.exit(1);
    }
    source = source.replace(matcher, replacement);
  }
  const lines = source.split("\n");
  pending.set(chunkPath, [lines[0], header, ...lines.slice(1)].join("\n"));
  console.log(`${patch} ${NodePath.basename(chunkPath)}: patched (${edits.length} edits)`);
}
for (const [chunkPath, source] of pending) {
  NodeFS.writeFileSync(chunkPath, source);
  NodeChildProcess.execFileSync(process.execPath, ["--check", chunkPath]);
}
process.exit(unpatched ? 1 : 0);
