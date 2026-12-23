// @vitest-environment jsdom
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";

import {
  HTML_CSP,
  HTML_SANDBOX,
  blockLinkActivation,
  HtmlBlockRead,
  inertSrcDoc,
  PROTOTYPE_CSP,
  PROTOTYPE_SANDBOX,
  PrototypeRead,
} from "./blocks/sandboxedFrame";

/**
 * Locks the exact `sandbox`/CSP strings the security review depends on: no
 * `allow-same-origin` on Prototype; HtmlBlock same-origin alone, a CSP with no `'self'`,
 * no load-time navigation and no link activation. Plus annotatability and round-trip.
 */

function parse(html: string): HTMLElement {
  const el = document.createElement("div");
  el.innerHTML = html;
  return el;
}

const renderPrototype = (html = "<p>hi</p>") =>
  parse(renderToStaticMarkup(createElement(PrototypeRead, { data: { html }, blockId: "proto-1" })));
const renderHtmlBlock = (html = "<p>hi</p>") =>
  parse(renderToStaticMarkup(createElement(HtmlBlockRead, { data: { html }, blockId: "html-1" })));

// loom: vocabulary v2 — the theme injection and auto-height must not move the
// boundary: these are the exact strings the security review signed off.
describe("sandboxed frames — the boundary strings are unchanged", () => {
  it("keeps both sandbox and CSP strings byte-identical", () => {
    expect(PROTOTYPE_SANDBOX).toBe("allow-scripts allow-forms");
    expect(HTML_SANDBOX).toBe("allow-same-origin");
    expect(PROTOTYPE_CSP).toBe(
      "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; " +
        "img-src 'self' data:; font-src 'self' data:; frame-src 'none'; object-src 'none'; " +
        "base-uri 'none'; form-action 'none'",
    );
    expect(HTML_CSP).toBe(
      "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; " +
        "frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'",
    );
  });
});

describe("Prototype iframe — interactive but isolated", () => {
  it("uses sandbox 'allow-scripts allow-forms' with NO allow-same-origin", () => {
    const iframe = renderPrototype().querySelector("iframe")!;
    const sandbox = iframe.getAttribute("sandbox")!;
    expect(sandbox).toBe(PROTOTYPE_SANDBOX);
    expect(sandbox).toContain("allow-scripts");
    // The load-bearing isolation invariant: an opaque origin.
    expect(sandbox).not.toContain("allow-same-origin");
  });

  it("carries a strict srcdoc CSP: no remote script, no nested frames, locked base/form", () => {
    const srcdoc = renderPrototype().querySelector("iframe")!.getAttribute("srcdoc")!;
    expect(srcdoc).toContain(`content="${PROTOTYPE_CSP}"`);
    expect(PROTOTYPE_CSP).toContain("default-src 'none'");
    expect(PROTOTYPE_CSP).toContain("script-src 'self' 'unsafe-inline'"); // no remote CDNs
    expect(PROTOTYPE_CSP).toContain("frame-src 'none'");
    expect(PROTOTYPE_CSP).toContain("base-uri 'none'");
    expect(PROTOTYPE_CSP).toContain("form-action 'none'");
    expect(PROTOTYPE_CSP).not.toMatch(/https?:/); // no allow-listed remote origin
  });

  it("embeds the author html inside the sandbox srcdoc (never the parent DOM)", () => {
    const host = renderPrototype("<button id='x'>go</button>");
    // The interactive markup lives in the iframe's srcdoc, not the live figure.
    expect(host.querySelector("iframe")!.getAttribute("srcdoc")).toContain(
      "<button id='x'>go</button>",
    );
    expect(host.querySelector("button")).toBeNull();
  });
});

describe("HtmlBlock iframe — static, scripts fully disabled, same-origin", () => {
  it("grants allow-same-origin and NOTHING else (no scripts, forms, popups, navigation)", () => {
    const iframe = renderHtmlBlock().querySelector("iframe")!;
    expect(iframe.getAttribute("sandbox")).toBe(HTML_SANDBOX);
    // Same-origin is only safe because nothing in the frame can execute.
    expect(HTML_SANDBOX).toBe("allow-same-origin");
  });

  it("strips what navigates the frame on load (CSP has no navigation directive)", () => {
    const srcdoc = renderHtmlBlock(
      `<meta http-equiv="refresh" content="0;url=/api/x"><base href="/">` +
        `<a href="/api/a">a</a><p style="color:red">kept</p>`,
    )
      .querySelector("iframe")!
      .getAttribute("srcdoc")!;
    expect(srcdoc).not.toMatch(/refresh|<base/);
    expect(srcdoc).toContain(`content="${HTML_CSP}"`); // our CSP meta survives
    expect(srcdoc).toContain('<p style="color:red">kept</p>');
    expect(inertSrcDoc(srcdoc)).toBe(srcdoc); // idempotent
  });

  it("cancels every link activation, including links an href strip cannot see", () => {
    const doc = document.implementation.createHTMLDocument();
    blockLinkActivation(doc);
    doc.body.innerHTML =
      `<a href="/api/a">a</a><map><area href="/api/b"></map>` +
      `<svg><a><rect/></a></svg><div id="host"></div>` +
      `<details><summary>s</summary>body</details>`;
    // A link inside a shadow root (what declarative shadow DOM produces).
    const shadow = doc.getElementById("host")!.attachShadow({ mode: "open" });
    shadow.innerHTML = `<a href="/api/c"><span>c</span></a>`;
    const click = (el: Element) =>
      !el.dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true, composed: true }),
      );
    expect(click(doc.querySelector("a")!)).toBe(true);
    expect(click(doc.querySelector("area")!)).toBe(true);
    expect(click(doc.querySelector("rect")!)).toBe(true); // SVG <a>, href set later by SMIL
    expect(click(shadow.querySelector("span")!)).toBe(true);
    expect(click(doc.querySelector("summary")!)).toBe(false); // <details> still toggles
  });
});
