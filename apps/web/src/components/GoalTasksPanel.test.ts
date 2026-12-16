import { describe, expect, it } from "vite-plus/test";

import { resolveEditBlur } from "./GoalTasksPanel";

describe("resolveEditBlur", () => {
  describe("title (emptyReverts)", () => {
    it("resyncs (no dispatch) when the field was not edited, even if the server value moved", () => {
      // External `goal update` arrived while focused: draft is stale, but the user
      // did not touch the field, so blur must NOT commit the stale draft back.
      expect(
        resolveEditBlur({
          draft: "Old",
          serverValue: "Server changed",
          dirty: false,
          emptyReverts: true,
        }),
      ).toEqual({ dispatch: null });
    });
  });
});
