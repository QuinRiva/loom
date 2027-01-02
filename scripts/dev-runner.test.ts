// oxlint-disable effecttsgo/node-builtin-import -- builds real worktree layouts on disk.
import * as NodeServices from "@effect/platform-node/NodeServices";
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";
import * as NetService from "@t3tools/shared/Net";
import * as HostProcess from "@t3tools/shared/HostProcess";
import { afterAll, assert, describe, it } from "@effect/vitest";
import * as ConfigProvider from "effect/ConfigProvider";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import * as PlatformError from "effect/PlatformError";
import * as Sink from "effect/Sink";
import * as Stream from "effect/Stream";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";

import {
  createDevRunnerEnv,
  resolveModePortOffsets,
  resolveRequestedPort,
  runDevRunnerWithInput,
} from "./dev-runner.ts"; // loom: resolveRequestedPort

const emptyConfigLayer = ConfigProvider.layer(ConfigProvider.fromEnv({ env: {} }));
const netServiceLayer = Layer.succeed(NetService.NetService, {
  canListenOnHost: () => Effect.succeed(true),
  probeListenOnHost: () => Effect.succeed(true),
  isPortAvailableOnLoopback: () => Effect.succeed(true),
  hasListenerOnHost: () => Effect.succeed(false),
  reserveLoopbackPort: () => Effect.succeed(49_152),
  findAvailablePort: (port) => Effect.succeed(port),
});

function mockProcess(exit: number | PlatformError.PlatformError) {
  const exitCode =
    typeof exit === "number"
      ? Effect.succeed(ChildProcessSpawner.ExitCode(exit))
      : Effect.fail(exit);
  return ChildProcessSpawner.makeHandle({
    pid: ChildProcessSpawner.ProcessId(1),
    exitCode,
    exitStatus: Effect.map(exitCode, (code) => ({ _tag: "Exited", code })),
    isRunning: Effect.succeed(false),
    kill: () => Effect.void,
    unref: Effect.succeed(Effect.void),
    stdin: Sink.drain,
    stdout: Stream.empty,
    stderr: Stream.empty,
    all: Stream.empty,
    getInputFd: () => Sink.drain,
    getOutputFd: () => Stream.empty,
  });
}

// The runner locks its home on disk, so tests never point it at a shared path.
const devServerHome = NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "t3code-dev-runner-"));
afterAll(() => NodeFS.rmSync(devServerHome, { recursive: true, force: true }));

const devServerInput = {
  mode: "dev:server",
  t3Home: devServerHome,
  browser: undefined,
  autoBootstrapProjectFromCwd: undefined,
  logWebSocketEvents: undefined,
  host: undefined,
  port: 13_773,
  devUrl: undefined,
  dryRun: false,
  share: false,
  built: false,
  runArgs: ["--inspect", "secret-token-value"],
} as const;

it.layer(NodeServices.layer)("dev-runner", (it) => {
  describe("createDevRunnerEnv", () => {
    it.effect.each(["dev", "dev:web", "dev:desktop"] as const)(
      "pins Vite to the host of the URL it announces in %s mode",
      (mode) =>
        Effect.gen(function* () {
          // An inherited value, like one from .env, must not move Vite's bind.
          const env = yield* createDevRunnerEnv({
            mode,
            baseEnv: { T3CODE_DEV_WEB_HOST: "::1" },
            serverOffset: 0,
            webOffset: 0,
            t3Home: undefined,
            browser: undefined,
            autoBootstrapProjectFromCwd: undefined,
            logWebSocketEvents: undefined,
            host: undefined,
            port: undefined,
            devUrl: undefined,
          });
          assert.equal(env.T3CODE_DEV_WEB_HOST, "127.0.0.1");
          assert.equal(env.VITE_DEV_SERVER_URL, "http://127.0.0.1:5733");
        }),
    );

    it.effect("turns product analytics off unless the developer opts in", () =>
      Effect.gen(function* () {
        const input = {
          mode: "dev",
          serverOffset: 0,
          webOffset: 0,
          t3Home: undefined,
          browser: undefined,
          autoBootstrapProjectFromCwd: undefined,
          logWebSocketEvents: undefined,
          host: undefined,
          port: undefined,
          devUrl: undefined,
        } as const;
        const byDefault = yield* createDevRunnerEnv({ ...input, baseEnv: {} });
        const optedIn = yield* createDevRunnerEnv({
          ...input,
          baseEnv: { T3CODE_TELEMETRY_ENABLED: "true" },
        });

        assert.equal(byDefault.T3CODE_TELEMETRY_ENABLED, "false");
        assert.equal(optedIn.T3CODE_TELEMETRY_ENABLED, "true");
      }),
    );

    // loom: port-scoped dev homes keep concurrent worktree instances isolated.
    it.effect("isolates concurrent web-dev instances by port-scoping T3CODE_HOME", () =>
      Effect.gen(function* () {
        const path = yield* Path.Path;
        const first = yield* createDevRunnerEnv({
          mode: "dev",
          baseEnv: {},
          serverOffset: 0,
          webOffset: 0,
          t3Home: "/tmp/shared",
          browser: undefined,
          autoBootstrapProjectFromCwd: undefined,
          logWebSocketEvents: undefined,
          host: undefined,
          port: undefined,
          devUrl: undefined,
        });
        const second = yield* createDevRunnerEnv({
          mode: "dev",
          baseEnv: {},
          serverOffset: 1,
          webOffset: 1,
          t3Home: "/tmp/shared",
          browser: undefined,
          autoBootstrapProjectFromCwd: undefined,
          logWebSocketEvents: undefined,
          host: undefined,
          port: undefined,
          devUrl: undefined,
        });

        assert.equal(
          first.T3CODE_HOME,
          path.join(path.resolve("/tmp/shared"), "dev-instances", "13773"),
        );
        assert.equal(
          second.T3CODE_HOME,
          path.join(path.resolve("/tmp/shared"), "dev-instances", "13774"),
        );
        assert.notEqual(first.T3CODE_HOME, second.T3CODE_HOME);
      }),
    );

    it.effect("keeps a shared T3CODE_HOME for desktop dev", () =>
      Effect.gen(function* () {
        const path = yield* Path.Path;
        const env = yield* createDevRunnerEnv({
          mode: "dev:desktop",
          baseEnv: {},
          serverOffset: 0,
          webOffset: 0,
          t3Home: "/tmp/my-t3",
          browser: undefined,
          autoBootstrapProjectFromCwd: undefined,
          logWebSocketEvents: undefined,
          host: undefined,
          port: undefined,
          devUrl: undefined,
        });

        assert.equal(env.T3CODE_HOME, path.resolve("/tmp/my-t3"));
      }),
    );

    it.effect.each(["dev"] as const)("leaves the client backend URLs unset in %s mode", (mode) =>
      Effect.gen(function* () {
        const env = yield* createDevRunnerEnv({
          mode,
          baseEnv: {
            VITE_HTTP_URL: "http://localhost:1234",
            VITE_WS_URL: "ws://localhost:1234",
          },
          serverOffset: 0,
          webOffset: 0,
          t3Home: undefined,
          browser: undefined,
          autoBootstrapProjectFromCwd: undefined,
          logWebSocketEvents: undefined,
          host: undefined,
          port: undefined,
          devUrl: undefined,
        });

        assert.equal(env.VITE_HTTP_URL, undefined);
        assert.equal(env.VITE_WS_URL, undefined);
        assert.equal(env.T3CODE_PORT, "13773");
        // Vite binds 127.0.0.1; a `localhost` pairing link could open another account's ::1.
        assert.equal(env.VITE_DEV_SERVER_URL, "http://127.0.0.1:5733");
        // Vite binds this even when a HOST from .env would point it elsewhere.
        assert.equal(env.T3CODE_DEV_WEB_HOST, "127.0.0.1");
        assert.equal(env.T3CODE_SINGLE_ORIGIN_DEV, "1");
      }),
    );

    it.effect("drops an inherited T3CODE_HOST and T3CODE_LAN from a parent T3 server", () =>
      Effect.gen(function* () {
        const env = yield* createDevRunnerEnv({
          mode: "dev",
          baseEnv: { T3CODE_PORT: "3773", T3CODE_HOST: "0.0.0.0", T3CODE_LAN: "true" },
          serverOffset: 0,
          webOffset: 0,
          t3Home: undefined,
          browser: undefined,
          autoBootstrapProjectFromCwd: undefined,
          logWebSocketEvents: undefined,
          host: undefined,
          port: undefined,
          devUrl: undefined,
        });

        assert.equal(env.T3CODE_PORT, "13773");
        assert.equal(env.T3CODE_HOST, undefined);
        assert.equal(env.T3CODE_LAN, undefined);
      }),
    );
  });

  // loom: a busy requested/ambient port is discarded rather than bound.
  describe("resolveRequestedPort", () => {
    it.effect("honours an explicitly free requested port unchanged", () =>
      Effect.gen(function* () {
        const result = yield* resolveRequestedPort({
          port: 14_500,
          checkPortAvailability: () => Effect.succeed(true),
        });
        assert.deepStrictEqual(result, { effectivePort: 14_500, requestedPortBusy: false });
      }),
    );

    it.effect("discards a busy requested/ambient port so the caller scans", () =>
      Effect.gen(function* () {
        const result = yield* resolveRequestedPort({
          port: 13_900,
          checkPortAvailability: () => Effect.succeed(false),
        });
        assert.deepStrictEqual(result, { effectivePort: undefined, requestedPortBusy: true });
      }),
    );

    it.effect("treats an absent port as no request", () =>
      Effect.gen(function* () {
        const result = yield* resolveRequestedPort({
          port: undefined,
          checkPortAvailability: () => Effect.succeed(false),
        });
        assert.deepStrictEqual(result, { effectivePort: undefined, requestedPortBusy: false });
      }),
    );
  });

  describe("resolveModePortOffsets", () => {
    it.effect("uses a shared fallback offset for dev mode", () =>
      Effect.gen(function* () {
        const taken = new Set([13773, 5733]);
        const offsets = yield* resolveModePortOffsets({
          mode: "dev",
          startOffset: 0,
          explicitServerPort: undefined,
          hasExplicitDevUrl: false,
          checkPortAvailability: (port) => Effect.succeed(!taken.has(port)),
        });

        assert.deepStrictEqual(offsets, { serverOffset: 1, webOffset: 1 });
      }),
    );
  });

  describe("runDevRunnerWithInput", () => {
    it.effect("expands a home-relative T3 home the way the server does", () =>
      Effect.gen(function* () {
        const path = yield* Path.Path;
        const homeFor = (t3Home: string, mode: "dev" | "dev:desktop" = "dev") =>
          createDevRunnerEnv({
            mode,
            baseEnv: {},
            serverOffset: 0,
            webOffset: 0,
            t3Home,
            browser: undefined,
            autoBootstrapProjectFromCwd: undefined,
            logWebSocketEvents: undefined,
            host: undefined,
            port: undefined,
            devUrl: undefined,
          }).pipe(
            Effect.provideService(HostProcess.HomeDirectory, "/home/dev"),
            Effect.map((env) => env.T3CODE_HOME),
          );

        // loom: port-scoped dev home (DL-1500)
        const scoped = (home: string) => path.join(home, "dev-instances", "13773");
        assert.equal(yield* homeFor("~/t3-dev"), scoped(path.join("/home/dev", "t3-dev")));
        assert.equal(yield* homeFor("~"), scoped("/home/dev"));
        assert.equal(yield* homeFor("~\\t3-dev"), scoped(path.join("/home/dev", "t3-dev")));
        assert.equal(yield* homeFor("  ~/t3-dev  "), scoped(path.join("/home/dev", "t3-dev")));
        assert.equal(yield* homeFor("~someone/t3-dev"), scoped(path.resolve("~someone/t3-dev")));
        assert.equal(yield* homeFor("relative/t3-dev"), scoped(path.resolve("relative/t3-dev")));
        assert.equal(yield* homeFor("/tmp/t3-dev"), scoped(path.resolve("/tmp/t3-dev")));
        // An explicit ~/.t3 would put state in the live userdata. Browser dev scopes it by port;
        // desktop dev leaves it implicit, which selects ~/.t3/dev.
        assert.equal(yield* homeFor("~/.t3"), scoped(path.join("/home/dev", ".t3")));
        assert.equal(yield* homeFor("~/.t3/", "dev:desktop"), undefined);
        assert.equal(yield* homeFor("/home/dev/.t3/", "dev:desktop"), undefined);
      }),
    );

    // A shared origin means a remote browser, where unbundled dev's
    // per-module waterfall pays a tailnet round trip per import level. The
    // runner defaults bundled dev on for the spawned stack, but only
    // defaults: an explicit T3CODE_BUNDLED_DEV (even "0") must pass through.
    describe("--share spawn wiring", () => {
      const shareSpawned = (input: {
        readonly ambientBundledDev?: string | undefined;
        readonly built?: boolean;
        readonly host?: string;
      }) =>
        Effect.gen(function* () {
          let captured: Record<string, string | undefined> | undefined;
          let vpArgs: ReadonlyArray<string> = [];
          const tailscaleCalls: Array<ReadonlyArray<string>> = [];
          const spawnerLayer = Layer.succeed(
            ChildProcessSpawner.ChildProcessSpawner,
            ChildProcessSpawner.make((command) => {
              const spawned = command as unknown as {
                readonly command: string;
                readonly args: ReadonlyArray<string>;
                readonly options?: { readonly env?: Record<string, string | undefined> };
              };
              if (spawned.command === "vp") {
                captured = spawned.options?.env;
                vpArgs = spawned.args;
                return Effect.succeed(mockProcess(0));
              }
              tailscaleCalls.push(spawned.args);
              return Effect.succeed(
                ChildProcessSpawner.makeHandle({
                  pid: ChildProcessSpawner.ProcessId(2),
                  exitCode: Effect.succeed(ChildProcessSpawner.ExitCode(0)),
                  exitStatus: Effect.succeed({
                    _tag: "Exited",
                    code: ChildProcessSpawner.ExitCode(0),
                  }),
                  isRunning: Effect.succeed(false),
                  kill: () => Effect.void,
                  unref: Effect.succeed(Effect.void),
                  stdin: Sink.drain,
                  stdout: spawned.args.includes("status")
                    ? Stream.make(
                        new TextEncoder().encode(
                          JSON.stringify({ Self: { DNSName: "host.example.ts.net." } }),
                        ),
                      )
                    : Stream.empty,
                  stderr: Stream.empty,
                  all: Stream.empty,
                  getInputFd: () => Sink.drain,
                  getOutputFd: () => Stream.empty,
                }),
              );
            }),
          );

          yield* runDevRunnerWithInput({
            ...devServerInput,
            mode: "dev",
            port: undefined,
            share: true,
            built: input.built ?? false,
            host: input.host,
          }).pipe(
            Effect.provide(Layer.mergeAll(emptyConfigLayer, netServiceLayer, spawnerLayer)),
            Effect.provideService(HostProcess.Platform, "linux"),
            Effect.provideService(
              HostProcess.Environment,
              input.ambientBundledDev === undefined
                ? {}
                : { T3CODE_BUNDLED_DEV: input.ambientBundledDev },
            ),
          );

          return { env: captured, vpArgs, tailscaleCalls };
        });

      it.effect("--built --host :: targets the IPv6 loopback a v6-only wildcard answers on", () =>
        Effect.gen(function* () {
          const { env, tailscaleCalls } = yield* shareSpawned({ built: true, host: "::" });
          const serve = tailscaleCalls.find((args) => args.includes("--bg"));
          assert.equal(serve?.at(-1), `http://[::1]:${env?.T3CODE_PORT}`);
        }),
      );

      // The server binds 127.0.0.1 for `localhost`; the name could reach another account's ::1.
      it.effect("--built --host localhost targets the backend's numeric loopback", () =>
        Effect.gen(function* () {
          const { env, tailscaleCalls } = yield* shareSpawned({ built: true, host: "localhost" });
          const serve = tailscaleCalls.find((args) => args.includes("--bg"));
          assert.equal(serve?.at(-1), `http://127.0.0.1:${env?.T3CODE_PORT}`);
        }),
      );
    });

    describe("t3 home precedence", () => {
      // loom: every web-dev home is port-scoped (`<base>/dev-instances/<port>`),
      // so precedence is asserted on the base the scoping is applied to.
      const devInstance = (base: string) => NodePath.join(base, "dev-instances", "13773");
      const makeWorktree = Effect.acquireRelease(
        Effect.sync(() => {
          const root = NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "t3-devrunner-"));
          NodeFS.writeFileSync(
            NodePath.join(root, ".git"),
            "gitdir: /elsewhere/.git/worktrees/x\n",
          );
          return root;
        }),
        (root) => Effect.sync(() => NodeFS.rmSync(root, { recursive: true, force: true })),
      );

      const spawnedHome = (input: {
        readonly t3Home: string | undefined;
        readonly cwd: string;
        readonly ambientHome: string | undefined;
      }) =>
        Effect.gen(function* () {
          let captured: Record<string, string | undefined> | undefined;
          const spawnerLayer = Layer.succeed(
            ChildProcessSpawner.ChildProcessSpawner,
            ChildProcessSpawner.make((command) => {
              captured = (
                command as {
                  readonly options?: { readonly env?: Record<string, string | undefined> };
                }
              ).options?.env;
              return Effect.succeed(mockProcess(0));
            }),
          );

          yield* runDevRunnerWithInput({ ...devServerInput, t3Home: input.t3Home }).pipe(
            Effect.provide(Layer.mergeAll(emptyConfigLayer, netServiceLayer, spawnerLayer)),
            Effect.provideService(HostProcess.Platform, "linux"),
            Effect.provideService(HostProcess.WorkingDirectory, input.cwd),
            // No ~/.t3 here, so these runs never seed from this machine's install.
            Effect.provideService(HostProcess.HomeDirectory, NodePath.join(input.cwd, "home")),
            Effect.provideService(
              HostProcess.Environment,
              input.ambientHome === undefined ? {} : { T3CODE_HOME: input.ambientHome },
            ),
          );

          return captured?.T3CODE_HOME;
        });

      it.effect("prefers the worktree .t3 over an ambient T3CODE_HOME", () =>
        Effect.gen(function* () {
          const path = yield* Path.Path;
          const root = yield* makeWorktree;
          const home = yield* spawnedHome({
            t3Home: undefined,
            cwd: root,
            ambientHome: path.join(root, "ambient-home"),
          });
          assert.equal(home, devInstance(path.join(path.resolve(root), ".t3")));
        }).pipe(Effect.scoped),
      );

      it.effect("seeds a worktree database from the live install only when it has none", () =>
        Effect.gen(function* () {
          const path = yield* Path.Path;
          const root = yield* makeWorktree;
          const home = path.join(root, "home");
          NodeFS.mkdirSync(path.join(home, ".t3", "userdata"), { recursive: true });
          NodeFS.writeFileSync(path.join(home, ".t3", "userdata", "statev2.sqlite"), "");

          const spawnedArgs = (seed: boolean | undefined, environment: NodeJS.ProcessEnv = {}) =>
            Effect.gen(function* () {
              const spawned: Array<ReadonlyArray<string>> = [];
              const spawnerLayer = Layer.succeed(
                ChildProcessSpawner.ChildProcessSpawner,
                ChildProcessSpawner.make((command) => {
                  const { args, options } = command as unknown as {
                    readonly args: ReadonlyArray<string>;
                    readonly options?: { readonly env?: NodeJS.ProcessEnv };
                  };
                  // loom: the env's T3CODE_HOME is the live home migrate-dev-db refuses to rebuild
                  spawned.push([...args, `T3CODE_HOME=${options?.env?.T3CODE_HOME}`]);
                  return Effect.succeed(mockProcess(0));
                }),
              );
              yield* runDevRunnerWithInput({ ...devServerInput, t3Home: undefined, seed }).pipe(
                Effect.provide(Layer.mergeAll(emptyConfigLayer, netServiceLayer, spawnerLayer)),
                Effect.provideService(HostProcess.Platform, "linux"),
                Effect.provideService(HostProcess.WorkingDirectory, root),
                Effect.provideService(HostProcess.HomeDirectory, home),
                Effect.provideService(HostProcess.Environment, environment),
                // Each run is its own runner process, which releases the state directory lock.
                Effect.scoped,
              );
              return spawned.filter((args) =>
                args.some((arg) => arg.endsWith("migrate-dev-db.ts")),
              );
            });

          assert.deepStrictEqual(yield* spawnedArgs(false), []);
          const [seedArgs] = yield* spawnedArgs(undefined);
          assert.includeMembers(
            [...(seedArgs ?? [])],
            ["--base-dir", devInstance(path.join(root, ".t3"))],
          ); // loom: port-scoped home
          assert.includeMembers(
            [...(seedArgs ?? [])],
            [
              "--source",
              path.join(home, ".t3", "userdata", "statev2.sqlite"),
              `T3CODE_HOME=${path.join(home, ".t3")}`,
            ],
          );
          // loom: an ambient T3CODE_HOME is the live install (the cockpit's ~/.t3/cockpit)
          const live = path.join(root, "live");
          NodeFS.mkdirSync(path.join(live, "userdata"), { recursive: true });
          NodeFS.writeFileSync(path.join(live, "userdata", "statev2.sqlite"), "");
          const [liveArgs] = yield* spawnedArgs(undefined, { T3CODE_HOME: live });
          assert.includeMembers(
            [...(liveArgs ?? [])],
            ["--source", path.join(live, "userdata", "statev2.sqlite"), `T3CODE_HOME=${live}`],
          );

          // Either database means the worktree already has data.
          for (const name of ["state.sqlite", "statev2.sqlite"]) {
            const file = path.join(devInstance(path.join(root, ".t3")), "userdata", name); // loom
            NodeFS.mkdirSync(path.dirname(file), { recursive: true });
            NodeFS.writeFileSync(file, "");
            assert.deepStrictEqual(yield* spawnedArgs(undefined), []);
            NodeFS.rmSync(file);
          }
        }).pipe(Effect.scoped),
      );
    });
  });
});
