import * as NodeURL from "node:url";

import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";

import { findEsmImportsOfExternalPackages } from "./cli-executable-imports.ts";

// loom: the runtime-closure test below roots at the server's selected externals.
import serverPackageJson from "../../apps/server/package.json" with { type: "json" };
import {
  isRuntimeExternalCliDependency,
  findInlinedExternalPackages,
  selectCliRuntimeExternalDependencies,
  shouldBundleCliDependency,
} from "./cli-external-packages.ts";

// Native bindings live in optionalDependencies; checking dependencies alone misses them.
const PackageManifest = Schema.Struct({
  dependencies: Schema.optional(Schema.Record(Schema.String, Schema.String)),
  optionalDependencies: Schema.optional(Schema.Record(Schema.String, Schema.String)),
  peerDependencies: Schema.optional(Schema.Record(Schema.String, Schema.String)),
  peerDependenciesMeta: Schema.optional(
    Schema.Record(Schema.String, Schema.Struct({ optional: Schema.optional(Schema.Boolean) })),
  ),
});
type PackageManifest = typeof PackageManifest.Type;

const decodeManifest = Schema.decodeUnknownSync(Schema.fromJsonString(PackageManifest));

describe("shouldBundleCliDependency", () => {
  it("leaves native addons and their dlopen wrappers external", () => {
    for (const id of [
      "node-pty",
      "ffi-rs",
      "@yuuang/ffi-rs-win32-x64-msvc",
      "@ff-labs/fff-node",
      "@napi-rs/keyring",
      "transcribe-cpp",
      "@transcribe-cpp/win32-x64-cpu-vulkan",
      "koffi",
      "onnxruntime-node",
      "@clerk/electron-passkeys",
      "node-addon-api",
    ]) {
      assert.strictEqual(shouldBundleCliDependency(id), false, id);
    }
  });
});

it.layer(NodeServices.layer)("external package dependency closure", (it) => {
  // Read the pnpm store directly: isolation hides transitive names and exports maps can block package.json.
  // loom: names come from the store's directory names and a manifest is read only when a closure
  // reaches it; reading all 2,300 up front took minutes on a cold cache on a loaded host.
  const readInstalledPackages = Effect.gen(function* () {
    const fileSystem = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const storeDir = path.resolve(
      path.dirname(NodeURL.fileURLToPath(import.meta.url)),
      "../../node_modules/.pnpm",
    );

    // `@scope+name@1.0.0_peer@2.0.0`: the name runs to the first `@` past the start, `/` spelt `+`.
    const manifestPaths = new Map<string, string>();
    for (const entry of yield* fileSystem
      .readDirectory(storeDir)
      .pipe(Effect.orElseSucceed((): ReadonlyArray<string> => []))) {
      const at = entry.indexOf("@", 1);
      const name = entry.slice(0, at).replace("+", "/");
      if (at > 0 && !manifestPaths.has(name)) {
        manifestPaths.set(name, path.join(storeDir, entry, "node_modules", name, "package.json"));
      }
    }

    const get = (name: string) => {
      const manifestPath = manifestPaths.get(name);
      return manifestPath === undefined
        ? Effect.undefined
        : fileSystem
            .readFileString(manifestPath)
            .pipe(
              Effect.map(decodeManifest),
              Effect.catchTags({ PlatformError: () => Effect.undefined }),
            );
    };
    return { names: [...manifestPaths.keys()], get };
  }).pipe(Effect.cached, Effect.runSync);

  const isRuntimeExternal = isRuntimeExternalCliDependency;
  // Only onnxruntime-node's postinstall requires these; its runtime needs onnxruntime-common.
  const installScriptOnly = new Set([
    "onnxruntime-node -> adm-zip",
    "onnxruntime-node -> global-agent",
  ]);

  it.effect("keeps every runtime dependency of an external package external too", () =>
    Effect.gen(function* () {
      const installed = yield* readInstalledPackages;
      const violations: string[] = [];
      const seen = new Set<string>();
      const queue = installed.names.filter(isRuntimeExternal);
      // loom: the CLI archive and desktop stages run a production install of the
      // selected server roots, which brings each root's whole dependency closure
      // (onnxruntime's, sharp's, …). Only a dependency outside every selected
      // root's closure can be missing at runtime.
      const installedWithRoots = new Set<string>();
      const rootQueue = Object.keys(
        selectCliRuntimeExternalDependencies(serverPackageJson.dependencies),
      );
      for (const name of rootQueue) {
        if (installedWithRoots.has(name)) continue;
        installedWithRoots.add(name);
        const manifest = yield* installed.get(name);
        rootQueue.push(
          ...Object.keys({ ...manifest?.dependencies, ...manifest?.optionalDependencies }),
        );
      }

      for (const name of queue) {
        if (seen.has(name)) continue;
        seen.add(name);

        const manifest = yield* installed.get(name);
        if (!manifest) continue;

        const declared = {
          ...manifest.dependencies,
          ...manifest.optionalDependencies,
          ...manifest.peerDependencies,
        };
        for (const dependency of Object.keys(declared)) {
          if (installScriptOnly.has(`${name} -> ${dependency}`)) continue;
          if (!isRuntimeExternal(dependency) && !installedWithRoots.has(dependency)) {
            violations.push(`${name} -> ${dependency}`);
          }
          if (!seen.has(dependency)) queue.push(dependency);
        }
      }

      assert.deepStrictEqual(
        violations,
        [],
        `these dependencies of external packages would be bundled away and fail to resolve under WSL: ${violations.join(", ")}`,
      );
    }),
  );

  // The stage installs only externals the server lists, so a required peer must be reachable from them.
  it.effect("stages a provider for every required peer of a staged external", () =>
    Effect.gen(function* () {
      const fileSystem = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const installed = yield* readInstalledPackages;
      const server = decodeManifest(
        yield* fileSystem.readFileString(
          path.resolve(
            path.dirname(NodeURL.fileURLToPath(import.meta.url)),
            "../../apps/server/package.json",
          ),
        ),
      );

      const staged = new Set<string>();
      const queue = Object.keys(selectCliRuntimeExternalDependencies(server.dependencies ?? {}));
      for (const name of queue) {
        if (staged.has(name)) continue;
        staged.add(name);
        const manifest = yield* installed.get(name);
        queue.push(
          ...Object.keys({ ...manifest?.dependencies, ...manifest?.optionalDependencies }),
        );
      }

      const missing: string[] = [];
      for (const name of staged) {
        const manifest = yield* installed.get(name);
        for (const peer of Object.keys(manifest?.peerDependencies ?? {})) {
          if (!manifest?.peerDependenciesMeta?.[peer]?.optional && !staged.has(peer)) {
            missing.push(`${name} -> ${peer}`);
          }
        }
      }

      assert.deepStrictEqual(
        missing,
        [],
        `these peers of staged external packages are missing from the packaged app; add them to apps/server dependencies: ${missing.join(", ")}`,
      );
    }),
  );
});

describe("findInlinedExternalPackages", () => {
  it("flags an external package that was inlined", () => {
    const result = findInlinedExternalPackages([
      "\0rolldown/runtime.js",
      "../../node_modules/.pnpm/node-addon-api@7.1.1/node_modules/node-addon-api/index.js",
      "../../node_modules/.pnpm/node-gyp-build-optional-packages@5.2.2/node_modules/node-gyp-build-optional-packages/index.js",
      "../src/server/main.ts",
    ]);

    assert.deepStrictEqual(result.inlined, ["node-addon-api", "node-gyp-build-optional-packages"]);
    assert.strictEqual(result.moduleCount, 4);
  });
});

describe("findEsmImportsOfExternalPackages", () => {
  it("flags static and dynamic imports of file-backed packages", () => {
    const source = [
      'import { FileFinder } from "@ff-labs/fff-node";',
      'import * as fs from "fs";',
      'import { createRequire } from "node:module";',
      'const pty = () => import("node-pty");',
      'const data = () => import("@ff-labs/fff-bin-linux-x64-gnu", { with: { type: "json" } });',
      'const lazy = () => import(/* @vite-ignore */ "ffi-rs");',
      'const local = () => import("./chunk-abc.mjs");',
    ].join("\n");

    assert.deepStrictEqual(findEsmImportsOfExternalPackages(source), [
      "@ff-labs/fff-bin-linux-x64-gnu",
      "@ff-labs/fff-node",
      "ffi-rs",
      "node-pty",
    ]);
  });
});
