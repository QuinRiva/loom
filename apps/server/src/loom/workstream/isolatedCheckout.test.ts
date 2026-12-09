/**
 * The release of a finished isolated checkout over real temporary repositories, every git command
 * it runs recorded: a checkout is removed only when nothing in it could be lost, and the commands
 * are read-only checks plus at most one `worktree remove` without force (plan §8).
 */
import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";

import * as ServerConfig from "../../config.ts";
import * as ServerSettings from "../../serverSettings.ts";
import * as GitVcsDriver from "../../vcs/GitVcsDriver.ts";
import * as VcsProcess from "../../vcs/VcsProcess.ts";
import { checkRecreationRoom, DiskFloorBytes, diskRoomRefusal } from "./diskFloor.ts";
import { releaseIsolatedCheckout } from "./isolatedCheckout.ts";

const Platform = Layer.mergeAll(NodeServices.layer, NodeCrypto.layer);
const ConfigLayer = ServerConfig.layerTest(process.cwd(), { prefix: "t3-loom-release-" }).pipe(
  Layer.provide(Platform),
);
const TestLayer = Layer.mergeAll(
  GitVcsDriver.layer.pipe(Layer.provide(VcsProcess.layer), Layer.provide(ConfigLayer)),
  ConfigLayer,
  ServerSettings.layerTest(),
).pipe(Layer.provideMerge(Platform));

/** The only git commands a release may run, by their first argument. */
const READ_ONLY = new Set(["status", "ls-files", "symbolic-ref", "for-each-ref", "merge-base"]);

/** A repository on `main`, pushed to a bare `origin`, with Loom-like ignore and rebuildable lists. */
const makeRepository = Effect.fn("test.makeRepository")(function* (
  lists: { readonly gitignore: string; readonly rebuildable: string } = {
    gitignore: "node_modules/\n.artifacts/\ndist/\n*.tsbuildinfo\n",
    rebuildable: "dist/\n*.tsbuildinfo\n",
  },
) {
  const fs = yield* FileSystem.FileSystem;
  const git = yield* GitVcsDriver.GitVcsDriver;
  const directory = yield* fs.makeTempDirectoryScoped({ prefix: "loom-release-" });
  const repo = `${directory}/repo`;
  yield* fs.makeDirectory(repo);
  const run = (cwd: string, args: ReadonlyArray<string>) =>
    Effect.map(git.execute({ operation: "release-test", cwd, args: [...args] }), (result) =>
      result.stdout.trim(),
    );
  yield* run(repo, ["init", "-b", "main"]);
  yield* run(repo, ["config", "user.name", "Test"]);
  yield* run(repo, ["config", "user.email", "test@example.test"]);
  yield* fs.makeDirectory(`${repo}/.t3code`);
  yield* fs.writeFileString(`${repo}/.gitignore`, lists.gitignore);
  yield* fs.writeFileString(`${repo}/.t3code/rebuildable`, lists.rebuildable);
  yield* fs.writeFileString(`${repo}/app.ts`, "export {};\n");
  yield* run(repo, ["add", "."]);
  yield* run(repo, ["commit", "-m", "base"]);
  yield* run(repo, ["init", "--bare", `${directory}/remote.git`]);
  yield* run(repo, ["remote", "add", "origin", `${directory}/remote.git`]);
  yield* run(repo, ["push", "-u", "origin", "main"]);
  let checkouts = 0;
  /** A checkout of a new branch from `main`, as an isolated child's starts. */
  const checkout = Effect.fn("test.checkout")(function* () {
    const path = `${directory}/child-${++checkouts}`;
    yield* run(repo, ["worktree", "add", "-b", `child-${checkouts}`, path, "main"]);
    return path;
  });
  /** Releases `path`, recording every git command; asserts they are read-only plus one remove. */
  const release = Effect.fn("test.release")(function* (path: string, parentBranch?: string) {
    const commands: Array<ReadonlyArray<string>> = [];
    const result = yield* releaseIsolatedCheckout({
      projectRoot: repo,
      worktreePath: path,
      parentBranch: parentBranch ?? null,
    }).pipe(
      Effect.provideService(GitVcsDriver.GitVcsDriver, {
        ...git,
        execute: (input) => {
          commands.push(input.args);
          return git.execute(input);
        },
        removeWorktree: (input) => {
          commands.push(["worktree", "remove", ...(input.force ? ["--force"] : []), input.path]);
          return git.removeWorktree(input);
        },
      }),
    );
    const removes = commands.filter((args) => args[0] === "worktree");
    assert.deepEqual(
      commands.filter((args) => args[0] !== "worktree" && !READ_ONLY.has(args[0]!)),
      [],
    );
    assert.deepEqual(removes, result.removed ? [["worktree", "remove", path]] : []);
    assert.equal(yield* fs.exists(path), !result.removed);
    return result;
  });
  return { directory, repo, run, checkout, release, fs };
});

it.layer(TestLayer)("releasing an isolated checkout", (it) => {
  it.effect(
    "removes a clean, pushed checkout holding only rebuildable files, keeping its branch",
    () =>
      Effect.scoped(
        Effect.gen(function* () {
          const { run, checkout, release, fs, repo } = yield* makeRepository();
          const path = yield* checkout();
          yield* fs.makeDirectory(`${path}/node_modules/pkg`, { recursive: true });
          yield* fs.writeFileString(`${path}/node_modules/pkg/index.js`, "");
          // A directory holding only rebuildable content, which `ls-files --directory` would fold.
          yield* fs.makeDirectory(`${path}/tools/node_modules/pkg`, { recursive: true });
          yield* fs.writeFileString(`${path}/tools/node_modules/pkg/index.js`, "");
          yield* fs.makeDirectory(`${path}/dist`);
          yield* fs.writeFileString(`${path}/dist/app.js`, "");
          yield* fs.writeFileString(`${path}/tsconfig.tsbuildinfo`, "");
          assert.deepEqual(yield* release(path), { removed: true });
          assert.equal(yield* run(repo, ["branch", "--list", "child-1"]), "child-1");
        }),
      ),
  );

  it.effect("keeps a checkout with anything that could be lost", () =>
    Effect.scoped(
      Effect.gen(function* () {
        const { run, checkout, release, fs } = yield* makeRepository();
        const removed = (path: string, parentBranch?: string) =>
          Effect.map(release(path, parentBranch), (result) => result.removed);

        // An ignored file the project has not listed as rebuildable: an agent's HTML artefact.
        const artefact = yield* checkout();
        yield* fs.makeDirectory(`${artefact}/.artifacts`);
        yield* fs.writeFileString(`${artefact}/.artifacts/report.html`, "<p>report</p>");
        assert.deepEqual(yield* release(artefact), {
          removed: false,
          reason: "untracked files are not on the rebuildable list, such as .artifacts/report.html",
        });

        // An untracked file next to rebuildable ones in the same directory.
        const mixed = yield* checkout();
        yield* fs.makeDirectory(`${mixed}/dist`);
        yield* fs.writeFileString(`${mixed}/dist/app.js`, "");
        yield* fs.writeFileString(`${mixed}/notes.md`, "mine");
        assert.isFalse(yield* removed(mixed));

        const modified = yield* checkout();
        yield* fs.writeFileString(`${modified}/app.ts`, "export const changed = 1;\n");
        assert.isFalse(yield* removed(modified));

        const staged = yield* checkout();
        yield* fs.writeFileString(`${staged}/new.ts`, "export {};\n");
        yield* run(staged, ["add", "new.ts"]);
        assert.isFalse(yield* removed(staged));

        const detached = yield* checkout();
        yield* run(detached, ["checkout", "--detach"]);
        assert.isFalse(yield* removed(detached));

        // A commit that is on no remote: kept, unless the parent's branch already holds it.
        const unpushed = yield* checkout();
        yield* fs.writeFileString(`${unpushed}/fix.ts`, "export {};\n");
        yield* run(unpushed, ["add", "fix.ts"]);
        yield* run(unpushed, ["commit", "-m", "fix"]);
        assert.deepEqual(yield* release(unpushed, "main"), {
          removed: false,
          reason: "its head commit is on no remote branch and not in its parent's branch",
        });
        yield* run(unpushed, ["branch", "parent", "HEAD"]);
        assert.isTrue(yield* removed(unpushed, "parent"));
      }),
    ),
  );

  it.effect("Loom's own list lets go of what builds and setup make, never what a hand made", () =>
    Effect.scoped(
      Effect.gen(function* () {
        const fs = yield* FileSystem.FileSystem;
        const root = `${import.meta.dirname}/../../../../..`;
        const { directory, run, checkout, release } = yield* makeRepository({
          gitignore: yield* fs.readFileString(`${root}/.gitignore`),
          rebuildable: yield* fs.readFileString(`${root}/.t3code/rebuildable`),
        });
        const write = (path: string, file: string) =>
          fs
            .makeDirectory(`${path}/${file.slice(0, file.lastIndexOf("/") + 1)}`, {
              recursive: true,
            })
            .pipe(Effect.andThen(fs.writeFileString(`${path}/${file}`, "made")));
        const removed = (path: string) => Effect.map(release(path), (result) => result.removed);

        // What an agent or a person made by hand: scratch in .t3, a .env, a build folder, evidence.
        for (const file of [
          ".t3/perf-before/run.json",
          ".t3/dev-instances/13773/scratch/README.md",
          ".t3/dev-instances/13773/worktrees/repo/fix.ts",
          ".env",
          "docs/build/notes.md",
          "evidence/render-1.png",
        ]) {
          const path = yield* checkout();
          yield* write(path, file);
          assert.deepEqual(yield* release(path), {
            removed: false,
            reason: `untracked files are not on the rebuildable list, such as ${file}`,
          });
        }
        // A tracked file edited where `git status` cannot see it.
        for (const flag of ["--assume-unchanged", "--skip-worktree"]) {
          const path = yield* checkout();
          yield* run(path, ["update-index", flag, "app.ts"]);
          yield* fs.writeFileString(`${path}/app.ts`, "export const local = 1;\n");
          assert.equal(yield* run(path, ["status", "--porcelain"]), "");
          assert.isFalse(yield* removed(path));
        }

        // What a dev server, the setup script, a desktop build and lint-plan.mjs make.
        const generated = yield* checkout();
        for (const file of [
          ".t3/dev-instances/13773/userdata/statev2.sqlite",
          ".t3/dev-instances/13773/caches/pi.json",
          ".t3/dev-instances/13773/usage-host-id",
          ".t3/caches/pi.json",
          ".t3/setup-done",
          "apps/desktop/build/x64/t3-apple-speech",
          "plans/demo/render.html",
          "plans/demo/render-1.png",
        ])
          yield* write(generated, file);
        // The setup script links the main checkout's .env; removal takes the link, not the file.
        yield* write(directory, "main.env");
        yield* fs.symlink(`${directory}/main.env`, `${generated}/.env`);
        assert.isTrue(yield* removed(generated));
        assert.equal(yield* fs.readFileString(`${directory}/main.env`), "made");
      }),
    ),
  );

  it.effect("without a rebuildable list only node_modules may go", () =>
    Effect.scoped(
      Effect.gen(function* () {
        const { run, checkout, release, fs } = yield* makeRepository();
        const listless = yield* checkout();
        yield* run(listless, ["rm", "-q", ".t3code/rebuildable"]);
        yield* run(listless, ["commit", "-q", "-m", "no list"]);
        yield* run(listless, ["push", "-q", "origin", "HEAD"]);
        yield* fs.makeDirectory(`${listless}/dist`);
        yield* fs.writeFileString(`${listless}/dist/app.js`, "");
        assert.isFalse((yield* release(listless)).removed);
        yield* fs.remove(`${listless}/dist`, { recursive: true });
        yield* fs.makeDirectory(`${listless}/node_modules`);
        yield* fs.writeFileString(`${listless}/node_modules/x.js`, "");
        assert.isTrue((yield* release(listless)).removed);
      }),
    ),
  );

  it.effect("refuses a checkout the disk has no room for, at spawn and before recreation", () =>
    Effect.gen(function* () {
      assert.isUndefined(
        yield* diskRoomRefusal(1, 3).pipe(Effect.provideService(DiskFloorBytes, 0)),
      );
      const full = Effect.provideService(DiskFloorBytes, Number.MAX_SAFE_INTEGER);
      assert.match(
        (yield* diskRoomRefusal(2, 1).pipe(full))!,
        /^The disk has no room for 2 more checkouts: [\d.]+ GB free, with 1 isolated child still waiting for its\. Each checkout is allowed 2\.0 GB and [\d.]+ GB is kept free, so [\d.]+ GB is needed\.$/,
      );
      // Only a missing checkout with a branch to recreate it from is checked.
      yield* checkRecreationRoom({ worktreePath: process.cwd(), branch: "main" }).pipe(full);
      yield* checkRecreationRoom({ worktreePath: "/nonexistent/scratch", branch: null }).pipe(full);
      const error = yield* checkRecreationRoom({
        worktreePath: "/nonexistent/checkout",
        branch: "child",
      }).pipe(full, Effect.flip);
      assert.equal(error._tag, "CheckoutNoRoomError");
      assert.match(
        error.message,
        /^Could not recreate the checkout at \/nonexistent\/checkout\. The disk has no room/,
      );
    }),
  );
});
