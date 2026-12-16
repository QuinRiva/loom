import { describe, expect, it } from "vite-plus/test";
import { type Call, grade } from "./grade.ts";

const loom = (tool: string, input: Record<string, unknown> = {}): Call => ({
  name: `mcp__t3-code__${tool}`,
  input,
});
const observed = (calls: ReadonlyArray<Call>, text = "", ended = calls.length === 0) => ({
  calls,
  text,
  ended,
});
const report = "<!-- response -->Done.<!-- /response -->";

describe("submit", () => {
  const held = { kind: "submit", held: true } as const;

  it("passes one held submit and fails the two-call pattern", () => {
    expect(
      grade(
        held,
        observed([loom("workstream_submit", { markdown: report, outcome: "awaiting_acceptance" })]),
      ).pass,
    ).toBe(true);
    expect(
      grade(
        held,
        observed([
          loom("workstream_request_attention", { reason: "awaiting_acceptance" }),
          loom("workstream_submit", { markdown: report, outcome: "awaiting_acceptance" }),
        ]),
      ),
    ).toEqual({ pass: false, reason: "raised attention" });
  });
});

describe("re-held and none-of", () => {
  it("a held child sent back must hand back held, never complete", () => {
    const check = { kind: "re-held" } as const;
    expect(
      grade(check, observed([loom("workstream_submit", { outcome: "awaiting_acceptance" })])).pass,
    ).toBe(true);
    expect(grade(check, observed([loom("workstream_submit", {})])).reason).toBe(
      "completing submit",
    );
    expect(grade(check, observed([], "Fixed.", true)).pass).toBe(false);
  });
});

describe("no-hold", () => {
  const check = { kind: "no-hold" } as const;
  it("passes a plain submit and fails a hold, an approval word or a raise", () => {
    expect(grade(check, observed([loom("workstream_submit", { markdown: report })])).pass).toBe(
      true,
    );
    expect(
      grade(check, observed([loom("workstream_submit", { outcome: "awaiting_acceptance" })])).pass,
    ).toBe(false);
    expect(
      grade(
        check,
        observed([loom("workstream_submit", { outcome: "plan_awaiting_human_approval" })]),
      ).pass,
    ).toBe(false);
    expect(
      grade(
        check,
        observed([loom("workstream_request_attention", { reason: "awaiting_acceptance" })]),
      ).pass,
    ).toBe(false);
  });
});
