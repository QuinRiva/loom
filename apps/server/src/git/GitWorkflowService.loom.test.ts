// loom: a server booted on a copy of another home's database never pulls a checkout it does not
// own (DL-81, DL-3528). Real git: a clone one commit behind its remote, pulled only while the
// foreign-home guard is off.
import { assert, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";

import * as ServerConfig from "../config.ts";
import { layerRealGit } from "../orchestration-v2/ProviderTurnStartService.testkit.ts";
import * as GitVcsDriver from "../vcs/GitVcsDriver.ts";
import { setForeignDatabaseForTest } from "../workspace/foreignHomeGuard.loom.ts";
import * as GitWorkflowService from "./GitWorkflowService.ts";

it.layer(layerRealGit)("GitWorkflowService (loom)", (it) => {
  it.effect("refuses the automatic pull while the foreign-home guard is engaged", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const { baseDir } = yield* ServerConfig.ServerConfig;
      const driver = yield* GitVcsDriver.GitVcsDriver;
      const workflow = yield* GitWorkflowService.GitWorkflowService;
      const git = (cwd: string, args: ReadonlyArray<string>) =>
        driver
          .execute({ operation: "test.foreignHomePull", cwd, args })
          .pipe(Effect.map((result) => result.stdout.trim()));
      const remote = path.join(baseDir, "remote.git");
      const [clone, other] = [path.join(baseDir, "clone"), path.join(baseDir, "other")];
      yield* fs.makeDirectory(remote);
      yield* git(remote, ["init", "--bare", "-b", "main"]);
      for (const checkout of [clone, other]) {
        yield* git(baseDir, ["clone", remote, checkout]);
        yield* git(checkout, ["config", "user.name", "Test"]);
        yield* git(checkout, ["config", "user.email", "test@example.com"]);
      }
      yield* git(other, ["commit", "--allow-empty", "-m", "base"]);
      yield* git(other, ["push", "origin", "HEAD:main"]);
      yield* git(clone, ["pull", "origin", "main"]);
      yield* git(clone, ["branch", "--set-upstream-to=origin/main", "main"]);
      yield* git(other, ["commit", "--allow-empty", "-m", "ahead"]);
      yield* git(other, ["push", "origin", "HEAD:main"]);
      yield* git(clone, ["fetch", "origin"]);
      const before = yield* git(clone, ["rev-parse", "HEAD"]);

      const refused = yield* Effect.acquireUseRelease(
        Effect.sync(() =>
          setForeignDatabaseForTest({
            worktreesDir: "/this-home/worktrees",
            recordedExample: "/elsewhere",
          }),
        ),
        () => workflow.autoPullDefaultBranch(clone, "main"),
        () => Effect.sync(() => setForeignDatabaseForTest(null)),
      );
      assert.strictEqual(refused, "foreign-home");
      assert.strictEqual(yield* git(clone, ["rev-parse", "HEAD"]), before);

      const pulled = yield* workflow.autoPullDefaultBranch(clone, "main");
      assert.notStrictEqual(pulled, "foreign-home");
      assert.strictEqual(
        yield* git(clone, ["rev-parse", "HEAD"]),
        yield* git(other, ["rev-parse", "HEAD"]),
      );
    }),
  );
});
