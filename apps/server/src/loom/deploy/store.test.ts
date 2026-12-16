// oxlint-disable effecttsgo/node-builtin-import -- publish is tested against real git repositories.
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";

import { describe, expect, it } from "vite-plus/test";

import {
  type KeptCopy,
  type Manifest,
  markCurrent,
  planRetention,
  publish,
  readPublished,
  releaseOfArgv,
  type ReleaseRecord,
  run,
  storePaths,
} from "./store.ts";

const record = (id: string, status: ReleaseRecord["status"], builtAt = id): ReleaseRecord => ({
  id,
  ref: "main",
  sha: `${id}-sha`,
  builtAt,
  status,
});
const manifestOf = (...records: ReadonlyArray<ReleaseRecord>): Manifest => ({
  releases: Object.fromEntries(records.map((entry) => [entry.id, entry])),
});
const statuses = (manifest: Manifest) =>
  Object.fromEntries(Object.values(manifest.releases).map((entry) => [entry.id, entry.status]));

describe("markCurrent", () => {
  it("leaves exactly one current and keeps the fields Jacob's refresh reads", () => {
    const next = markCurrent(
      manifestOf(
        record("a", "ready"),
        record("b", "previous"),
        record("c", "current"),
        record("d", "ready"),
      ),
      "d",
    );
    expect(statuses(next)).toEqual({ a: "ready", b: "ready", c: "previous", d: "current" });
    expect(Object.keys(next.releases.d!).toSorted()).toEqual([
      "builtAt",
      "id",
      "ref",
      "sha",
      "status",
    ]);
  });
});

const copy = (updateId: string, at: string, fromRelease: string, toRelease: string): KeptCopy => ({
  updateId,
  fromVersion: "x",
  targetVersion: "y",
  fromRelease,
  toRelease,
  at,
});

describe("planRetention", () => {
  it("never removes a release a kept copy returns to", () => {
    const removed = planRetention({
      manifest: manifestOf(
        record("r1", "ready"),
        record("r2", "ready"),
        record("r3", "ready"),
        record("r4", "previous"),
        record("r5", "current"),
      ),
      keepReleases: 3,
      copies: [
        copy("u2", "2026-11-02T00:00:00Z", "r1", "r2"),
        copy("u4", "2026-11-04T00:00:00Z", "r3", "r4"),
        copy("u5", "2026-11-05T00:00:00Z", "r4", "r5"),
      ],
      launcher: undefined,
    });
    expect(removed).toEqual([]);
  });

  it("never removes the current or previous release, however old", () => {
    const removed = planRetention({
      manifest: manifestOf(
        record("old-current", "current", "2020"),
        record("old-previous", "previous", "2021"),
        record("n1", "ready", "2026-1"),
        record("n2", "ready", "2026-2"),
      ),
      keepReleases: 3,
      copies: [],
      launcher: undefined,
    });
    expect(removed).toEqual(["n1"]);
  });

  it("never removes the release the running launcher was started from", () => {
    const plan = (launcher: string | undefined) =>
      planRetention({
        manifest: manifestOf(
          record("r1", "ready"),
          record("r2", "ready"),
          record("r3", "ready"),
          record("r4", "previous"),
          record("r5", "current"),
        ),
        keepReleases: 3,
        copies: [],
        launcher,
      });
    expect(plan(undefined).toSorted()).toEqual(["r1", "r2"]);
    expect(plan("r1")).toEqual(["r2"]);
  });

  it("reads the launcher's release from its command line", () => {
    const releases = "/home/Carl/loom-releases/releases";
    expect(
      releaseOfArgv(
        ["node", `${releases}/r1/apps/server/dist/bin.mjs`, "__service-launcher"],
        releases,
      ),
    ).toBe("r1");
    expect(releaseOfArgv(["node", "/elsewhere/bin.mjs", "__service-launcher"], releases)).toBe(
      undefined,
    );
  });
});

describe("publish", () => {
  it("forces the branch to the running commit, backwards too, and never throws", () => {
    const root = NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "loom-publish-"));
    try {
      const remote = NodePath.join(root, "remote.git");
      const git = (...args: ReadonlyArray<string>) => {
        const done = run("git", args, root, {
          env: {
            ...process.env,
            GIT_AUTHOR_NAME: "test",
            GIT_AUTHOR_EMAIL: "test@example.invalid",
            GIT_COMMITTER_NAME: "test",
            GIT_COMMITTER_EMAIL: "test@example.invalid",
          },
        });
        expect(done.code, done.stderr).toBe(0);
        return done.stdout.trim();
      };
      git("init", "--bare", "--quiet", remote);
      const tree = git("-C", remote, "hash-object", "-t", "tree", "-w", "/dev/null");
      const older = git("-C", remote, "commit-tree", tree, "-m", "older");
      const newer = git("-C", remote, "commit-tree", tree, "-p", older, "-m", "newer");
      git("-C", remote, "update-ref", "refs/heads/main", newer);
      git("clone", "--bare", "--quiet", remote, storePaths(root).mirror);

      const lines: Array<string> = [];
      const config = { root, publishRef: "cockpit-live" };
      expect(readPublished(remote, "cockpit-live")).toBeNull();
      publish(config, newer, (line) => lines.push(line));
      expect(readPublished(remote, "cockpit-live")).toBe(newer);
      publish(config, older, (line) => lines.push(line));
      expect(readPublished(remote, "cockpit-live")).toBe(older);
      expect(lines).toEqual([
        `publish: cockpit-live at ${newer.slice(0, 7)}`,
        `publish: cockpit-live at ${older.slice(0, 7)}`,
      ]);

      git("-C", storePaths(root).mirror, "remote", "set-url", "origin", `${root}/gone.git`);
      publish(config, newer, (line) => lines.push(line));
      expect(lines[2]).toMatch(/^publish: could not push cockpit-live: /);
      expect(readPublished(`${root}/gone.git`, "cockpit-live")).toBeUndefined();

      publish({ root, publishRef: null }, newer, (line) => lines.push(line));
      expect(lines).toHaveLength(3);
    } finally {
      NodeFS.rmSync(root, { recursive: true, force: true });
    }
  });
});
