import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Stream from "effect/Stream";
import { ChildProcess, ChildProcessSpawner } from "effect/process";

import {
  assertShippableBranch,
  catchUpWithMain,
  contextLimitIncreases,
  planShipSteps,
  type ShipStep,
} from "./ship.ts";

const note = { message: "msg", summary: 'Fixes "#12": tables scroll', kind: "noticeable" } as const;

function stepKinds(steps: ReadonlyArray<ShipStep>): ReadonlyArray<string> {
  return steps.map((step) => step.kind);
}

it.effect("refuses to ship from protected branches", () =>
  Effect.gen(function* () {
    for (const branch of ["main", "master", "HEAD"]) {
      const error = yield* assertShippableBranch(branch).pipe(Effect.flip);
      assert.equal(error._tag, "ShipProtectedBranchError");
      assert.equal(error.branch, branch);
    }
  }),
);

it("skips the catch-up for an upstream-sync (merge-only) branch", () => {
  const steps = planShipSteps({ branch: "feature", ...note, mergeOnly: true });
  assert.notInclude(stepKinds(steps), "fetch");
  assert.notInclude(stepKinds(steps), "catch-up");
  // Everything else still runs.
  assert.include(stepKinds(steps), "check");
  assert.include(stepKinds(steps), "delete-branch");
});

it("deletes the remote branch explicitly and never uses --delete-branch", () => {
  const steps = planShipSteps({ branch: "feature", ...note, mergeOnly: false });
  const deleteStep = steps.find((step) => step.kind === "delete-branch");
  assert.deepEqual(deleteStep?.args, ["push", "origin", "--delete", "feature"]);
  for (const step of steps) {
    assert.notInclude(step.args, "--delete-branch");
  }
});

it("never pushes to main directly", () => {
  const steps = planShipSteps({ branch: "feature", ...note, mergeOnly: false });
  const pushSteps = steps.filter((step) => step.executable === "git" && step.args[0] === "push");
  for (const step of pushSteps) {
    assert.notInclude(step.args, "main");
  }
});

it("flags a Loom context limit the branch raises or removes, not one it lowers or adds", () => {
  assert.deepEqual(
    contextLimitIncreases({ root: 100, coder: 50, agents: 10 }, { root: 101, coder: 40, extra: 5 }),
    ["root: 100 → 101", "agents: 10 → removed"],
  );
});

// A real repo whose `origin/main` ref is a local `main`: `feat` and `main` edit the same line,
// `feat` merges `main` resolving the conflict, then commits again.
const gitRepo = Effect.fn("test.ship.gitRepo")(function* () {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const root = yield* fs.makeTempDirectoryScoped({ prefix: "t3-ship-catch-up-" });
  const run = (args: ReadonlyArray<string>) =>
    Effect.gen(function* () {
      const child = yield* spawner.spawn(ChildProcess.make("git", args, { cwd: root }));
      const [stdout, , exitCode] = yield* Effect.all(
        [
          Stream.mkString(Stream.decodeText(child.stdout)),
          Stream.runDrain(child.stderr),
          child.exitCode,
        ],
        { concurrency: "unbounded" },
      );
      return { stdout: stdout.trim(), exitCode: Number(exitCode) };
    }).pipe(Effect.scoped);
  const git = (...args: ReadonlyArray<string>) =>
    run(args).pipe(
      Effect.flatMap(({ stdout, exitCode }) =>
        exitCode === 0
          ? Effect.succeed(stdout)
          : Effect.die(new Error(`git ${args.join(" ")} exited ${exitCode}`)),
      ),
    );
  const commit = Effect.fn("test.ship.commit")(function* (file: string, text: string) {
    yield* fs.writeFileString(path.join(root, file), text);
    yield* git("add", file);
    yield* git("commit", "-q", "-m", `${file}: ${text.trim()}`);
  });
  const publishMain = () => git("update-ref", "refs/remotes/origin/main", "main");

  yield* git("init", "-q", "-b", "main");
  // An inherited GIT_DIR would point every command below at another repository.
  assert.equal(yield* git("rev-parse", "--absolute-git-dir"), path.join(root, ".git"));
  yield* git("config", "user.name", "ship test");
  yield* git("config", "user.email", "ship-test@example.invalid");
  yield* git("config", "commit.gpgsign", "false");
  yield* commit("a.txt", "base\n");
  yield* git("switch", "-q", "-c", "feat");
  yield* commit("a.txt", "feat\n");
  yield* git("switch", "-q", "main");
  yield* commit("a.txt", "main\n");
  yield* git("switch", "-q", "feat");
  yield* run(["merge", "-q", "main"]);
  yield* fs.writeFileString(path.join(root, "a.txt"), "resolved\n");
  yield* git("commit", "-q", "-a", "--no-edit");
  const resolution = yield* git("rev-parse", "HEAD");
  yield* commit("b.txt", "feat again\n");
  yield* publishMain();
  return { root, run, git, commit, publishMain, resolution };
});

it.live("catch-up leaves a merge-carrying branch that already contains origin/main untouched", () =>
  Effect.gen(function* () {
    const repo = yield* gitRepo();
    const head = yield* repo.git("rev-parse", "HEAD");
    yield* catchUpWithMain(repo.root);
    assert.equal(yield* repo.git("rev-parse", "HEAD"), head);
  }).pipe(Effect.scoped, Effect.provide(NodeServices.layer)),
);

it.live("catch-up merges origin/main into a merge-carrying branch, keeping its resolution", () =>
  Effect.gen(function* () {
    const repo = yield* gitRepo();
    const head = yield* repo.git("rev-parse", "HEAD");
    yield* repo.git("switch", "-q", "main");
    yield* repo.commit("c.txt", "main again\n");
    yield* repo.publishMain();
    yield* repo.git("switch", "-q", "feat");
    yield* catchUpWithMain(repo.root);
    const parents = (yield* repo.git("rev-list", "--parents", "-n1", "HEAD")).split(" ").slice(1);
    assert.deepEqual(parents, [head, yield* repo.git("rev-parse", "origin/main")]);
    const kept = yield* repo.run(["merge-base", "--is-ancestor", repo.resolution, "HEAD"]);
    assert.equal(kept.exitCode, 0);
    assert.equal(yield* repo.git("show", "HEAD:a.txt"), "resolved");
  }).pipe(Effect.scoped, Effect.provide(NodeServices.layer)),
);

it.live("catch-up rebases a linear branch onto origin/main", () =>
  Effect.gen(function* () {
    const repo = yield* gitRepo();
    yield* repo.git("switch", "-q", "-c", "linear", "main~1");
    yield* repo.commit("d.txt", "linear\n");
    yield* catchUpWithMain(repo.root);
    assert.equal(
      yield* repo.git("rev-parse", "HEAD~1"),
      yield* repo.git("rev-parse", "origin/main"),
    );
    assert.equal(yield* repo.git("show", "HEAD:d.txt"), "linear");
  }).pipe(Effect.scoped, Effect.provide(NodeServices.layer)),
);
