// @vitest-environment jsdom
import { describe, expect, it } from "vite-plus/test";

import { sanitizeWireframeHtml } from "./sanitizeWireframeHtml";

/**
 * The wireframe sanitiser is the second trust boundary: a hole here runs arbitrary
 * browser JS from an authored `.mdx`. Exploit shapes mirror `mdxPlan.test.ts`; also
 * covers the `data-wf-node` stamping contract.
 */

/** Parse a sanitised fragment into a live DOM to assert over structure. */
function parse(html: string): HTMLElement {
  const el = document.createElement("div");
  el.innerHTML = html;
  return el;
}

describe("sanitizeWireframeHtml — dangerous elements", () => {
  it("drops script/style/iframe/object/embed/link/meta/base/form/noscript", () => {
    const dirty =
      "<div>ok<script>globalThis.__pwned=1</script>" +
      "<style>body{display:none}</style><iframe src='x'></iframe>" +
      "<object data='x'></object><embed src='x'>" +
      "<link rel='stylesheet' href='x'><meta http-equiv='refresh'>" +
      "<base href='//evil'><form action='//evil'></form>" +
      "<noscript>n</noscript></div>";
    const clean = sanitizeWireframeHtml(dirty);
    for (const tag of [
      "<script",
      "<style",
      "<iframe",
      "<object",
      "<embed",
      "<link",
      "<meta",
      "<base",
      "<form",
      "<noscript",
    ]) {
      expect(clean).not.toContain(tag);
    }
    expect(clean).toContain("ok"); // benign content survives
  });
});

describe("sanitizeWireframeHtml — event handlers", () => {
  it("strips every on* handler attribute", () => {
    const clean = sanitizeWireframeHtml(
      "<button onclick=\"steal()\" onmouseover='x()'>hi</button>" +
        "<img src='data:image/png;base64,x' onerror='pwn()' />",
    );
    expect(clean).not.toMatch(/on\w+=/i);
    expect(clean).toContain("hi");
  });
});

describe("sanitizeWireframeHtml — unsafe URL schemes", () => {
  it("strips javascript: and obfuscated variants but keeps safe URLs", () => {
    const el = parse(
      sanitizeWireframeHtml(
        "<a href='javascript:alert(1)'>a</a>" +
          "<a href='java\tscript:alert(1)'>b</a>" + // whitespace-obfuscated
          "<a href='&#106;avascript:alert(1)'>c</a>" + // entity-obfuscated
          "<a href='https://ok.example'>d</a>" +
          "<a href='#anchor'>e</a>" +
          "<a href='/rel/path'>f</a>",
      ),
    );
    const hrefs = Array.from(el.querySelectorAll("a"), (a) => a.getAttribute("href"));
    // First three (all javascript:) dropped → null; safe ones retained.
    expect(hrefs.slice(0, 3)).toEqual([null, null, null]);
    expect(hrefs.slice(3)).toEqual(["https://ok.example", "#anchor", "/rel/path"]);
  });

  it("blocks data:text/html and data:image/svg+xml but allows raster data images", () => {
    const el = parse(
      sanitizeWireframeHtml(
        "<a href='data:text/html,<script>x</script>'>h</a>" +
          "<img src='data:image/svg+xml,<svg onload=1>' />" +
          "<img src='data:image/png;base64,iVBORw0KGgo=' />",
      ),
    );
    expect(el.querySelector("a")?.getAttribute("href")).toBeNull();
    const imgs = Array.from(el.querySelectorAll("img"), (i) => i.getAttribute("src"));
    expect(imgs[0]).toBeNull(); // svg+xml can script
    expect(imgs[1]).toContain("data:image/png"); // raster kept
  });
});

describe("sanitizeWireframeHtml — dangerous inline styles", () => {
  it("strips expression()/javascript: and viewport escapes (position:fixed, huge z-index)", () => {
    const el = parse(
      sanitizeWireframeHtml(
        "<div style='width:expression(alert(1))'>a</div>" +
          "<div style='background:url(javascript:alert(1))'>b</div>" +
          "<div style='position:fixed;inset:0;z-index:99999'>c</div>" +
          "<div style='position:sticky;top:0'>d</div>" +
          "<div style='color:var(--wf-ink);padding:8px'>e</div>",
      ),
    );
    const styles = Array.from(el.querySelectorAll("div"), (d) => d.getAttribute("style"));
    expect(styles.slice(0, 4)).toEqual([null, null, null, null]); // all dangerous → dropped
    expect(styles[4]).toContain("var(--wf-ink)"); // benign style kept
  });
});

/*
 * jsdom does not model SVG SMIL, the CSS cascade or foreign-content parsing, so these
 * assert on the sanitised OUTPUT: a dangerous node, attribute or style absent from the
 * output cannot run, whatever the runtime.
 */
describe("sanitizeWireframeHtml — SVG SMIL href animation [B1]", () => {
  it("drops <animate>/<set>/<animateTransform>/… so href can't be animated to javascript:", () => {
    const clean = sanitizeWireframeHtml(
      "<svg width='300' height='80'><a>" +
        "<animate attributeName='href' to='javascript:pwn()' begin='0s' dur='999s' fill='freeze'/>" +
        "<set attributeName='href' to='javascript:pwn()'/>" +
        "<animateTransform attributeName='transform' to='javascript:pwn()'/>" +
        "<animateMotion to='javascript:pwn()'/><animateColor to='javascript:pwn()'/>" +
        "<rect width='300' height='80'/><text x='20' y='40'>Sign in</text>" +
        "</a></svg>",
    );
    for (const tag of [
      "<animate",
      "<set",
      "<animatetransform",
      "<animatemotion",
      "<animatecolor",
    ]) {
      expect(clean.toLowerCase()).not.toContain(tag);
    }
    // Confirmed against the live DOM too (querySelector sees SVG-namespaced nodes).
    const el = parse(clean);
    expect(
      el.querySelectorAll("animate, set, animateTransform, animateMotion, animateColor").length,
    ).toBe(0);
    expect(clean).toContain("Sign in"); // benign content survives
  });
});

describe("sanitizeWireframeHtml — clickjacking containment bypasses [S1]", () => {
  it("neutralises comment-, escape-obfuscated position:fixed and bare position:absolute", () => {
    const el = parse(
      sanitizeWireframeHtml(
        "<div style='position/**/:/**/fixed;inset:0;z-index:9999'>a</div>" + // CSS comments
          "<div style='position:\\66\\69\\78\\65\\64;inset:0'>b</div>" + // \66\69\78\65\64 = fixed
          "<div style='position:absolute;inset:0;z-index:9999'>c</div>" + // absolute now covered
          "<div style='color:var(--wf-ink);padding:8px'>d</div>",
      ),
    );
    const styles = Array.from(el.querySelectorAll("div"), (d) => d.getAttribute("style"));
    expect(styles.slice(0, 3)).toEqual([null, null, null]); // all three bypasses dropped
    expect(styles[3]).toContain("var(--wf-ink)"); // benign style kept
  });
});

describe("sanitizeWireframeHtml — raw-text element hides handlers [S2]", () => {
  it("drops <xmp> so an <img onerror> inside it can't survive as text", () => {
    const clean = sanitizeWireframeHtml("<xmp><img src=x onerror=pwn()></xmp>ok");
    expect(clean.toLowerCase()).not.toContain("<xmp");
    expect(clean).not.toMatch(/onerror/i);
    expect(clean).toContain("ok");
  });
});

describe("sanitizeWireframeHtml — srcset scheme validation [S3]", () => {
  it("strips javascript: srcset but keeps a safe candidate list", () => {
    const el = parse(
      sanitizeWireframeHtml(
        "<img srcset='javascript:pwn() 1x' /><source srcset='/a.png 1x, /b.png 2x' />",
      ),
    );
    expect(el.querySelector("img")?.getAttribute("srcset")).toBeNull();
    expect(el.querySelector("source")?.getAttribute("srcset")).toContain("/a.png");
  });
});

describe("sanitizeWireframeHtml — reserved annotation attrs [SF1]", () => {
  it("strips inbound data-plan-block-type/-id and data-wf-node so foreign HTML can't pollute the id namespace", () => {
    const clean = sanitizeWireframeHtml(
      "<section data-plan-block-type='code' data-plan-block-id='real-1'>" +
        "<button data-wf-node='wf-0'>hijack</button></section>",
    );
    expect(clean).not.toMatch(/data-plan-block-type/i);
    expect(clean).not.toMatch(/data-plan-block-id/i);
    expect(clean).not.toMatch(/data-wf-node/i);
    expect(clean).toContain("hijack"); // benign content survives
  });
});
