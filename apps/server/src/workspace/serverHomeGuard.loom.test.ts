import { describe, expect, it } from "@effect/vitest";

import { selectServerBaseDir } from "./serverHomeGuard.loom.ts";

const COCKPIT = "/home/carl/.t3/cockpit";
const WORKTREE = `${COCKPIT}/worktrees/t3code-ea251a06/ws-guard`;

describe("selectServerBaseDir", () => {
  it("gives a worktree this install provisioned its own .t3, outranking T3CODE_HOME", () => {
    expect(
      selectServerBaseDir({
        envHome: COCKPIT,
        defaultHome: "/home/carl/.t3",
        worktreePath: WORKTREE,
      }),
    ).toEqual({ baseDir: `${WORKTREE}/.t3`, rule: "worktree", displacedHome: COCKPIT });
  });

  it("leaves an unrelated worktree on T3CODE_HOME (the deployed release tree)", () => {
    // `~/loom-releases/current` is a linked worktree of the release repo, and
    // deployctl's smoke boot runs from one too. Neither was provisioned by the
    // home they run against, so both keep their configured home.
    expect(
      selectServerBaseDir({
        envHome: COCKPIT,
        defaultHome: "/home/carl/.t3",
        worktreePath: "/home/carl/loom-releases/releases/20260922-051919-576d1e8",
      }),
    ).toEqual({ baseDir: COCKPIT, rule: "env" });
  });
});
