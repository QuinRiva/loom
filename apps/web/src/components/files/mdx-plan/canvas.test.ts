// @vitest-environment jsdom
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";

import { DesignRead } from "./blocks/screen";

/**
 * The board→pixel transform is the one geometry model for artboard layout and canvas
 * review anchors; node pins work on canvas artboards as on `<Screen>`; and the design
 * tier keeps branded theme classes while still being sanitised.
 */

function parse(html: string): HTMLElement {
  const el = document.createElement("div");
  el.innerHTML = html;
  return el;
}

describe("canvas / design tier — sanitised branded render", () => {
  const DIRTY =
    "<div class='wf-card bg-white shadow-xl' style='padding:8px'>Dashboard" +
    "<button onclick='pwn()'>x</button>" +
    "<img src=x onerror='pwn()' />" +
    "<svg><animate attributeName='href' to='javascript:pwn()'/></svg></div>";

  it("preserves theme classes for design fidelity while stripping exploit shapes", () => {
    const html = renderToStaticMarkup(
      createElement(DesignRead, { data: { surface: "browser", html: DIRTY }, blockId: "d1" }),
    );
    const el = parse(html);
    const artboard = el.querySelector('[data-plan-block-type="design"]')!;
    expect(artboard).not.toBeNull();
    expect(artboard.getAttribute("data-wf-fidelity")).toBe("design");
    expect(el.querySelector(".plan-design-surface")).not.toBeNull();

    // branded theme classes preserved (the wireframe tier would strip these)
    const card = el.querySelector(".wf-card")!;
    expect(card.className).toContain("bg-white");
    expect(card.className).toContain("shadow-xl");

    // still fully sanitised: no handlers, no SMIL, no script
    expect(html).not.toMatch(/onerror|onclick/i);
    expect(html.toLowerCase()).not.toContain("<animate");
    expect(html).not.toContain("<script");
    expect(html).toContain("Dashboard");
  });
});
