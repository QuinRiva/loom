// @vitest-environment jsdom
import { describe, expect, it } from "vite-plus/test";

import { compilePlanMdx } from "./MdxPlanRenderer";

/**
 * Contract test for the plan validator — authoring agents rely on it to gate
 * plans before handing them to the user, so each check class earns one case.
 */

describe("remark guard (renderer)", () => {
  it("rejects spread attributes at compile time", async () => {
    await expect(compilePlanMdx('<Code {...{"code": "x"}} />')).rejects.toThrow(/spread/i);
  });
});
