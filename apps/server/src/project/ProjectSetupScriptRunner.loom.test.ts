/**
 * loom: the worktree-readiness breadcrumb (DL-73) and the pnpm install rewrite,
 * re-hung in pull 9 (DL-97) on upstream's `ProjectService` harness. The V1-harness
 * originals are `quarantine/apps/server/src/project/ProjectSetupScriptRunner.test.ts` at tag
 * `loom-quarantine-final`.
 */
import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { describe, expect, it, vi } from "@effect/vitest";
import { ProjectId } from "@t3tools/contracts/baseSchemas";
import type { ProjectScript } from "@t3tools/contracts/project";
import type { TerminalEvent } from "@t3tools/contracts/terminal";
import * as HostProcess from "@t3tools/shared/HostProcess";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as Queue from "effect/Queue";
import * as Schema from "effect/Schema";
import * as TestClock from "effect/testing/TestClock";

import * as ProjectionStore from "../orchestration-v2/ProjectionStore.ts";
import * as ServerSettings from "../serverSettings.ts";
import * as TerminalManager from "../terminal/Manager.ts";
import * as ProjectService from "./ProjectService.ts";
import * as ProjectSetupScriptRunner from "./ProjectSetupScriptRunner.ts";
import {
  makeSetupTurns,
  WORKTREE_SETUP_STATE_FILE,
  WorktreeSetupState,
} from "./ProjectSetupScriptRunner.loom.ts";

const makeProject = (
  command: string,
  workspaceRoot: string,
  extraScripts: ReadonlyArray<ProjectScript> = [],
) => ({
  id: ProjectId.make("project-1"),
  title: "Project",
  workspaceRoot,
  repositoryIdentity: null,
  faviconPath: null,
  defaultModelSelection: null,
  scripts: [
    { id: "setup", name: "Setup", command, icon: "configure" as const, runOnWorktreeCreate: true },
    ...extraScripts,
  ],
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  deletedAt: null,
});

type TerminalService = TerminalManager.TerminalManager["Service"];

const terminalSession = (worktreePath: string) => ({
  threadId: "thread-1",
  terminalId: "setup-setup",
  cwd: worktreePath,
  worktreePath,
  status: "running" as const,
  pid: 123,
  history: "",
  exitCode: null,
  exitSignal: null,
  label: "setup-setup",
  updatedAt: "2026-01-01T00:00:00.000Z",
});

const runWith = <A, E, R>(
  project: ReturnType<typeof makeProject>,
  terminal: Pick<TerminalService, "open" | "write"> &
    Partial<Pick<TerminalService, "subscribe" | "closeIdle">>,
  effect: Effect.Effect<A, E, R>,
  fileSystem: Layer.Layer<FileSystem.FileSystem> = Layer.empty as never,
) =>
  effect.pipe(
    Effect.provide(
      ProjectSetupScriptRunner.layer.pipe(
        Layer.provide(
          Layer.mergeAll(
            Layer.mock(ProjectService.ProjectService)({
              getById: () => Effect.succeedSome(project),
              getByWorkspaceRoot: () => Effect.succeedSome(project),
            }),
            Layer.mock(TerminalManager.TerminalManager)({
              subscribe: () => Effect.succeed(() => undefined),
              closeIdle: () => Effect.void,
              // Upstream's setup run closes a surviving setup shell first.
              close: () => Effect.void,
              getShell: () => Effect.succeed("/bin/bash"),
              ...terminal,
            }),
            Layer.mock(ProjectionStore.ProjectionStoreV2)({
              getThreadShell: () => Effect.succeed(null),
            }),
            ServerSettings.layerTest(),
            NodeServices.layer,
            NodeCrypto.layer,
            fileSystem,
          ),
        ),
      ),
    ),
    Effect.provideService(HostProcess.Platform, "linux"),
    Effect.provideService(HostProcess.Environment, { SHELL: "/bin/bash" }),
  );

describe("ProjectSetupScriptRunner (loom)", () => {
  it.effect("uses pnpm frozen install when a pnpm worktree would otherwise run bun install", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const worktreePath = yield* fs.makeTempDirectory({ prefix: "t3-setup-pnpm-" });
      yield* fs.writeFileString(path.join(worktreePath, "pnpm-lock.yaml"), "");
      const writes = yield* Queue.unbounded<Parameters<TerminalService["write"]>[0]>();

      const written = yield* runWith(
        makeProject("bun install", worktreePath),
        {
          open: () => Effect.succeed(terminalSession(worktreePath)),
          write: (input) => Queue.offer(writes, input).pipe(Effect.asVoid),
        },
        Effect.gen(function* () {
          const runner = yield* ProjectSetupScriptRunner.ProjectSetupScriptRunner;
          yield* runner.runForThread({
            threadId: "thread-1",
            projectCwd: worktreePath,
            worktreePath,
          });
          // A quiet shell is typed into after upstream's readiness fallback.
          yield* TestClock.adjust("3 seconds");
          return yield* Queue.take(writes);
        }),
      );

      expect(written).toEqual({
        threadId: "thread-1",
        terminalId: "setup-setup",
        // Upstream types only into the shell it opened (the fixture's pid).
        expectedPid: 123,
        data: expect.stringMatching(
          /^ \( __t3_command=\$\(printf '%b_' 'pnpm install --frozen-lockfile'\); eval "\$\{__t3_command%_\}" \); printf '\\n__T3_SETUP_DONE___[0-9a-f]{32}:%s\\n' "\$\?"\r$/,
        ) as unknown as string,
      });
    }).pipe(Effect.provide(NodeServices.layer)),
  );

  /**
   * Starts a setup run in a real temp worktree whose `.git` file points at a
   * private gitdir (the linked-worktree shape), then settles it with `settle`:
   * a sentinel exit code, or `null` to leave the script hanging.
   */
  const runBreadcrumbScenario = (
    settle: number | null,
    afterStart: Effect.Effect<void> = Effect.void,
  ) =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const dir = yield* fs.makeTempDirectory({ prefix: "t3-setup-state-" });
      const worktreePath = path.join(dir, "worktree");
      const gitDir = path.join(dir, "gitdir");
      yield* fs.makeDirectory(worktreePath);
      yield* fs.makeDirectory(gitDir);
      yield* fs.writeFileString(path.join(worktreePath, ".git"), `gitdir: ${gitDir}\n`);
      const readState = fs
        .readFileString(path.join(gitDir, WORKTREE_SETUP_STATE_FILE))
        .pipe(
          Effect.flatMap(Schema.decodeUnknownEffect(Schema.fromJsonString(WorktreeSetupState))),
        );
      // A detached fiber writes the settled breadcrumb, so each state write is signalled.
      const stateWrites = yield* Queue.unbounded<void>();
      const signallingFileSystem = Layer.succeed(FileSystem.FileSystem, {
        ...fs,
        writeFileString: (file, data, options) =>
          fs
            .writeFileString(file, data, options)
            .pipe(
              Effect.ensuring(
                file.endsWith(WORKTREE_SETUP_STATE_FILE)
                  ? Queue.offer(stateWrites, undefined)
                  : Effect.void,
              ),
            ),
      });
      // A read can land mid-write (truncated file); the write's own signal follows it.
      const awaitStateStatus = Effect.fn("awaitStateStatus")(function* (status: string) {
        while (true) {
          const state = yield* readState.pipe(Effect.option);
          if (Option.isSome(state) && state.value.status === status) return state.value;
          yield* Queue.take(stateWrites);
        }
      });

      const listeners = new Set<(event: TerminalEvent) => Effect.Effect<void>>();
      const writes = yield* Queue.unbounded<string>();
      const closeIdle = vi.fn((_input: Parameters<TerminalService["closeIdle"]>[0]) => Effect.void);

      return yield* runWith(
        makeProject("echo setup", "/repo/project"),
        {
          open: () => Effect.succeed(terminalSession(worktreePath)),
          write: (input) => Queue.offer(writes, input.data).pipe(Effect.asVoid),
          closeIdle,
          subscribe: (next) =>
            Effect.sync(() => {
              listeners.add(next);
              return () => listeners.delete(next);
            }),
        },
        Effect.gen(function* () {
          const runner = yield* ProjectSetupScriptRunner.ProjectSetupScriptRunner;
          // No `observeCompletion`: the breadcrumb is written for every run.
          yield* runner.runForThread({
            threadId: "thread-1",
            projectCwd: "/repo/project",
            worktreePath,
          });

          expect(yield* readState).toMatchObject({
            status: "pending",
            scriptId: "setup",
            scriptName: "Setup",
          });
          yield* afterStart;
          if (settle === null) return { state: yield* awaitStateStatus("failed"), closeIdle };

          yield* TestClock.adjust("3 seconds");
          const sentinel = /__T3_SETUP_DONE___[0-9a-f]{32}:/.exec(yield* Queue.take(writes))?.[0];
          expect(sentinel).toBeDefined();
          const output: TerminalEvent = {
            type: "output",
            threadId: "thread-1",
            terminalId: "setup-setup",
            sequence: 1,
            // The prompt redraw after the sentinel is what upstream's completion waits for.
            data: `${sentinel}${settle}\r\n$ `,
          };
          yield* Effect.forEach([...listeners], (listener) => listener(output), { discard: true });
          return {
            state: yield* awaitStateStatus(settle === 0 ? "ready" : "failed"),
            closeIdle,
          };
        }),
        signallingFileSystem,
      );
    }).pipe(Effect.provide(NodeServices.layer));

  it.effect("writes a pending breadcrumb into the worktree gitdir and flips it to ready", () =>
    Effect.gen(function* () {
      const { state, closeIdle } = yield* runBreadcrumbScenario(0);
      expect(state).toMatchObject({ status: "ready", exitCode: 0 });
      // Upstream's idle-shell close runs even though no caller consumed `completion`.
      expect(closeIdle).toHaveBeenCalledWith({
        threadId: "thread-1",
        terminalId: "setup-setup",
        expectedPid: 123,
      });
    }),
  );

  it.effect("flips the breadcrumb to failed when the setup script exits non-zero", () =>
    Effect.gen(function* () {
      const { state, closeIdle } = yield* runBreadcrumbScenario(1);
      expect(state).toMatchObject({
        status: "failed",
        exitCode: 1,
        detail: "Setup script exited with code 1.",
      });
      expect(closeIdle).not.toHaveBeenCalled();
    }),
  );

  // The breadcrumb describes setup; a settle script (cargo clean, …) must neither rewrite it
  // nor have its command rewritten or wrapped (overlap D4).
  it.effect("a settle run leaves the setup breadcrumb and the settle command untouched", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const dir = yield* fs.makeTempDirectory({ prefix: "t3-settle-state-" });
      const worktreePath = path.join(dir, "worktree");
      const gitDir = path.join(dir, "gitdir");
      yield* fs.makeDirectory(worktreePath);
      yield* fs.makeDirectory(gitDir);
      yield* fs.writeFileString(path.join(worktreePath, ".git"), `gitdir: ${gitDir}\n`);
      yield* fs.writeFileString(path.join(worktreePath, "pnpm-lock.yaml"), "");
      const statePath = path.join(gitDir, WORKTREE_SETUP_STATE_FILE);
      const ready = '{"status":"ready","scriptId":"setup"}';
      yield* fs.writeFileString(statePath, ready);
      const writes = yield* Queue.unbounded<string>();

      const written = yield* runWith(
        makeProject("bun install", worktreePath, [
          {
            id: "clean",
            name: "Clean",
            command: "bun install",
            icon: "configure",
            runOnWorktreeCreate: false,
            runOnSettle: true,
          },
        ]),
        {
          open: () => Effect.succeed(terminalSession(worktreePath)),
          write: (input) => Queue.offer(writes, input.data).pipe(Effect.asVoid),
        },
        Effect.gen(function* () {
          const runner = yield* ProjectSetupScriptRunner.ProjectSetupScriptRunner;
          yield* runner.runForThread({
            threadId: "thread-1",
            projectCwd: worktreePath,
            worktreePath,
            trigger: "settle",
          });
          yield* TestClock.adjust("3 seconds");
          return yield* Queue.take(writes);
        }),
      );

      expect(written).toBe(" bun install\r");
      expect(yield* fs.readFileString(statePath)).toBe(ready);
    }).pipe(Effect.provide(NodeServices.layer)),
  );

  // Nothing upstream settles a hung script, and an agent polling `pending`
  // would wait on it forever.
  it.effect("flips the breadcrumb to failed when the setup script hangs for 30 minutes", () =>
    Effect.gen(function* () {
      const { state } = yield* runBreadcrumbScenario(null, TestClock.adjust("30 minutes"));
      expect(state).toMatchObject({
        status: "failed",
        detail: "Setup script timed out after 30 minutes.",
      });
    }),
  );

  it.effect(
    "setup turns go first come, first served, and a cancelled waiter gives up its place",
    () =>
      Effect.gen(function* () {
        const turns = makeSetupTurns(2);
        const queued = yield* Queue.unbounded<string>();
        const started = yield* Queue.unbounded<string>();
        const take = (name: string) =>
          turns
            .take({ name }, (line) => Queue.offer(queued, `${name}: ${line}`).pipe(Effect.asVoid))
            .pipe(Effect.tap(() => Queue.offer(started, name)));
        const releaseA = yield* take("a");
        const releaseB = yield* take("b");
        const c = yield* Effect.forkChild(take("c"));
        expect(yield* Queue.take(queued)).toBe(
          "c: Waiting for 1 other setup script to finish (2 run at once).",
        );
        const d = yield* Effect.forkChild(take("d"));
        expect(yield* Queue.take(queued)).toBe(
          "d: Waiting for 2 other setup scripts to finish (2 run at once).",
        );
        const e = yield* Effect.forkChild(take("e"));
        expect(yield* Queue.take(queued)).toBe(
          "e: Waiting for 3 other setup scripts to finish (2 run at once).",
        );
        expect([yield* Queue.take(started), yield* Queue.take(started)]).toEqual(["a", "b"]);

        yield* Fiber.interrupt(d);
        yield* releaseA;
        yield* releaseA; // a release is idempotent: it frees one turn, not two
        expect(yield* Queue.take(started)).toBe("c");
        const releaseC = yield* Fiber.join(c);
        yield* releaseB;
        expect(yield* Queue.take(started)).toBe("e");
        yield* releaseC;
        yield* yield* Fiber.join(e);
        expect(yield* Queue.size(started)).toBe(0);
      }),
  );

  it.effect("a run that fails holding a setup turn gives it back", () =>
    Effect.gen(function* () {
      const turns = makeSetupTurns(1);
      const run = turns.guarded((input: object) =>
        turns.take(input).pipe(Effect.andThen(Effect.fail("terminal did not open"))),
      );
      const failed = yield* run({}).pipe(Effect.flip);
      expect(failed).toBe("terminal did not open");
      // The only turn is free again, so this does not wait.
      const release = yield* turns.take({});
      yield* release;
    }),
  );

  // Two setup scripts still running hold both turns: a third waits with a line on its setup card
  // and opens its terminal only when one settles. A settle script never waits.
  it.effect("a third setup run waits for a turn; a settle run does not", () =>
    Effect.gen(function* () {
      const listeners = new Set<(event: TerminalEvent) => Effect.Effect<void>>();
      const opened = yield* Queue.unbounded<string>();
      const writes = yield* Queue.unbounded<{ threadId: string; data: string }>();
      const lines = yield* Queue.unbounded<string>();
      const worktreePath = "/repo/worktree";
      yield* runWith(
        makeProject("echo setup", "/repo/project", [
          {
            id: "clean",
            name: "Clean",
            command: "echo clean",
            icon: "configure",
            runOnWorktreeCreate: false,
            runOnSettle: true,
          },
        ]),
        {
          open: (input) =>
            Queue.offer(opened, `${input.threadId}:${input.terminalId.split("-")[0]}`).pipe(
              Effect.as(terminalSession(worktreePath)),
            ),
          write: (input) => Queue.offer(writes, input).pipe(Effect.asVoid),
          subscribe: (next) =>
            Effect.sync(() => {
              listeners.add(next);
              return () => listeners.delete(next);
            }),
        },
        Effect.gen(function* () {
          const runner = yield* ProjectSetupScriptRunner.ProjectSetupScriptRunner;
          const setup = (threadId: string) =>
            runner.runForThread({
              threadId,
              projectCwd: "/repo/project",
              worktreePath,
              observeCompletion: {
                onOutputLine: (line) =>
                  Queue.offer(lines, `${threadId}: ${line}`).pipe(Effect.asVoid),
              },
            });
          yield* setup("thread-1");
          yield* setup("thread-2");
          expect([yield* Queue.take(opened), yield* Queue.take(opened)]).toEqual([
            "thread-1:setup",
            "thread-2:setup",
          ]);
          const third = yield* Effect.forkChild(setup("thread-3"));
          expect(yield* Queue.take(lines)).toBe(
            "thread-3: Waiting for 1 other setup script to finish (2 run at once).",
          );
          yield* runner.runForThread({
            threadId: "thread-4",
            projectCwd: "/repo/project",
            worktreePath,
            trigger: "settle",
          });
          expect(yield* Queue.take(opened)).toBe("thread-4:settle");

          // thread-1's script settles: its sentinel, then the prompt redraw.
          yield* TestClock.adjust("3 seconds");
          let written = yield* Queue.take(writes);
          while (written.threadId !== "thread-1") written = yield* Queue.take(writes);
          const sentinel = /__T3_SETUP_DONE___[0-9a-f]{32}:/.exec(written.data)?.[0];
          expect(sentinel).toBeDefined();
          const output: TerminalEvent = {
            type: "output",
            threadId: "thread-1",
            terminalId: "setup-setup",
            sequence: 1,
            data: `${sentinel}0\r\n$ `,
          };
          yield* Effect.forEach([...listeners], (listener) => listener(output), { discard: true });
          expect(yield* Queue.take(opened)).toBe("thread-3:setup");
          expect((yield* Fiber.join(third)).status).toBe("started");
        }),
      );
    }).pipe(Effect.provide(NodeServices.layer)),
  );
});
