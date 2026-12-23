// @vitest-environment jsdom
import { OrchestrationMessageContext } from "@t3tools/contracts";
import * as Schema from "effect/Schema";
import { beforeEach, describe, expect, it } from "vite-plus/test";

import { reviewCommentContextRecord } from "~/lib/composerContextRecords";
import { assignBlockIds } from "../MdxPlanRenderer";
import { anchorForBlockElement, anchorFromRange, resolveAnchor } from "./anchoring";

/**
 * A silent anchoring bug mis-attaches a reviewer's comment to the wrong passage.
 * Covers the text-quote round-trip, heading-derived sections, disambiguation of
 * duplicate quotes, the whole-block fallback and detached resolution on real jsdom.
 */

const HTML = `<div data-plan-root>
  <h2 data-plan-block-id="sec-a">Overview</h2>
  <p data-plan-block-id="p1">The system uses a shared cache to reduce load.</p>
  <h2 data-plan-block-id="sec-b">Details</h2>
  <p data-plan-block-id="p2">Then the system uses a shared cache again here.</p>
  <figure data-plan-block-id="dia1" data-plan-block-type="diagram"><span>Node A</span><span>Node B</span></figure>
  <div data-plan-block-id="tbl1" data-plan-block-type="table"><table><tbody><tr><td>latency budget</td><td>120ms</td></tr></tbody></table></div>
</div>`;

let root: Element;

beforeEach(() => {
  document.body.innerHTML = HTML;
  root = document.querySelector("[data-plan-root]")!;
});

/** Build a `Range` over the `nth` (0-based) occurrence of `needle` in the tree. */
function rangeForText(needle: string, nth = 0): Range {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let seen = 0;
  let node = walker.nextNode();
  while (node) {
    const idx = (node as Text).data.indexOf(needle);
    if (idx !== -1 && seen++ === nth) {
      const range = document.createRange();
      range.setStart(node, idx);
      range.setEnd(node, idx + needle.length);
      return range;
    }
    node = walker.nextNode();
  }
  throw new Error(`needle not found: ${needle}`);
}

describe("anchoring \u2014 anchors survive the message wire", () => {
  // The send path JSON-encodes the message context, and JSON has no `undefined`:
  // an anchor carrying `blockType: undefined` (prose outside any plan block) or
  // `snippet: undefined` (a text-less block) failed the whole send with
  // "Expected JSON value at [\"message\"][\"context\"][\"records\"][0]".
  const encode = Schema.encodeUnknownSync(Schema.toCodecJson(OrchestrationMessageContext));
  const sendable = ({ anchor, quotedText }: NonNullable<ReturnType<typeof anchorFromRange>>) =>
    encode({
      version: 1,
      records: [
        reviewCommentContextRecord({
          kind: "mdx-anchor",
          id: "mdx-anchor:1:abc",
          filePath: "plans/x/plan.mdx",
          sectionId: anchor.sectionId ?? "file:plans/x/plan.mdx",
          sectionTitle: anchor.sectionTitle ?? "plan.mdx",
          rangeLabel: "annotation",
          text: "please reword this",
          anchor,
          quotedText,
        }),
      ],
    });

  it("encodes a prose selection outside any block and a text-less block", () => {
    expect(() => sendable(anchorFromRange(rangeForText("shared cache"), root)!)).not.toThrow();
    const empty = document.createElement("figure");
    empty.setAttribute("data-plan-block-type", "image");
    root.append(empty);
    expect(() => sendable(anchorForBlockElement(empty, root))).not.toThrow();
  });
});

describe("anchoring — context disambiguation", () => {
  it("resolves the 2nd occurrence of a duplicate quote via context", () => {
    const res = anchorFromRange(rangeForText("shared cache", 1), root);
    expect(res?.anchor.sectionTitle).toBe("Details");
    const back = resolveAnchor(res!.anchor, root);
    const container = back?.startContainer.parentElement?.closest("[data-plan-block-id]");
    expect(container?.getAttribute("data-plan-block-id")).toBe("p2");
  });
});

/**
 * Container blocks (`Columns`/`Tabs`) nest child blocks: id assignment must recurse,
 * and whole-block/section resolution must key on the *nested* block, not the
 * container or the first matching block.
 */
describe("anchoring — nested blocks in container blocks (A2)", () => {
  const NESTED_HTML = `<div data-plan-root>
    <h2>Before / After</h2>
    <div data-plan-block-type="columns">
      <figure data-plan-block-type="code"><span>before code</span></figure>
      <figure data-plan-block-type="code"><span>after code</span></figure>
    </div>
    <figure data-plan-block-type="diagram"><span>top diagram</span></figure>
  </div>`;

  function setup(): HTMLElement {
    document.body.innerHTML = NESTED_HTML;
    const nestedRoot = document.querySelector<HTMLElement>("[data-plan-root]")!;
    assignBlockIds(nestedRoot);
    return nestedRoot;
  }

  it("a whole-block anchor on a nested block resolves to that block, not the container or first match", () => {
    const nestedRoot = setup();
    const afterCode = nestedRoot.querySelectorAll('[data-plan-block-type="code"]')[1]!;
    const resolved = resolveAnchor(anchorForBlockElement(afterCode, nestedRoot).anchor, nestedRoot);
    expect(resolved?.toString()).toContain("after code");
    expect(resolved?.toString()).not.toContain("before code");
  });
});

describe("anchoring — detached resolution", () => {
  it("returns null when the quoted text no longer exists", () => {
    const res = anchorFromRange(rangeForText("shared cache"), root);
    document.body.innerHTML = `<div data-plan-root><p>totally different</p></div>`;
    const otherRoot = document.querySelector("[data-plan-root]")!;
    expect(resolveAnchor(res!.anchor, otherRoot)).toBeNull();
  });
});
