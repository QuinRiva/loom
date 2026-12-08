import { describe, expect, it } from "vite-plus/test";

import {
  MOBILE_DEFAULT_STORED_LAYOUT,
  resolveSidebarRowLayout,
  storedSidebarRowLayout,
} from "./threadRowLayout.ts";

const ids = (tokens: ReadonlyArray<{ id: string }>) => tokens.map((token) => token.id);

// Layouts as the editor saved them before Sub-threads and Goal tasks existed.
const SAVED_WEB = {
  top: ["projectIcon", "projectName", "spacer", "time"],
  middle: ["title:truncate"],
  bottom: [
    "environment:compact",
    "spacer",
    "terminals",
    "subagents",
    "pullRequest",
    "issues",
    "agents",
  ],
  hidden: ["branch:wide"],
  keep: [],
};

describe("Loom row items in a resolved layout", () => {
  it("puts both pills after the title of the web default, which still saves as {}", () => {
    const layout = resolveSidebarRowLayout({});
    expect(ids(layout.middle)).toEqual(["title", "subThreads", "goalTasks"]);
    expect(storedSidebarRowLayout(layout)).toEqual({});
  });

  it("keeps the phone's time last on its top line", () => {
    const layout = resolveSidebarRowLayout({}, MOBILE_DEFAULT_STORED_LAYOUT);
    expect(ids(layout.top)).toEqual(["projectIcon", "title", "subThreads", "goalTasks", "time"]);
    expect(storedSidebarRowLayout(layout, MOBILE_DEFAULT_STORED_LAYOUT)).toEqual({});
  });

  it("adds only the two pills to a saved web layout", () => {
    const layout = resolveSidebarRowLayout(SAVED_WEB);
    expect(ids(layout.middle)).toEqual(["title", "subThreads", "goalTasks"]);
    expect(ids(layout.top)).toEqual(SAVED_WEB.top);
    expect(
      layout.bottom.map((token) => (token.form ? `${token.id}:${token.form}` : token.id)),
    ).toEqual(SAVED_WEB.bottom);
    expect(ids(layout.hidden)).toEqual(["branch"]);
  });

  it("puts the pills before the time on a saved phone layout with Pull request hidden", () => {
    const layout = resolveSidebarRowLayout(
      {
        top: ["projectIcon", "title:wrap", "time"],
        bottom: ["environment:wide", "spacer", "agents"],
        hidden: ["projectName", "branch:wide", "terminals", "subagents", "issues", "pullRequest"],
        keep: ["middle", "bottom"],
      },
      MOBILE_DEFAULT_STORED_LAYOUT,
    );
    expect(ids(layout.top)).toEqual(["projectIcon", "title", "subThreads", "goalTasks", "time"]);
    expect(ids(layout.hidden)).toContain("pullRequest");
  });

  it("follows a title moved to the top line, leaving the middle empty", () => {
    const layout = resolveSidebarRowLayout({
      top: ["projectIcon", "title:truncate", "spacer", "time"],
      middle: [],
      bottom: ["projectName", "environment:wide", "spacer", "pullRequest", "agents"],
      hidden: ["branch:wide"],
    });
    expect(ids(layout.top)).toEqual([
      "projectIcon",
      "title",
      "subThreads",
      "goalTasks",
      "spacer",
      "time",
    ]);
    expect(layout.middle).toEqual([]);
  });
});
