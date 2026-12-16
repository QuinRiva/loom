import "~/index.css";
import "./documentViewer.css";

import type {
  DocumentViewerAppMessage,
  DocumentViewerPageMessage,
} from "@t3tools/shared/documentViewerBridge.loom";
import { describe, expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { render } from "../../../test/render";
import { DocumentViewerApp } from "./DocumentViewerApp";

const TOKEN = "test-token-0123456789";

/** Plays the mobile app's side of the bridge: what the page posts, and `init` as the app sends it. */
function installApp() {
  const received: DocumentViewerPageMessage[] = [];
  window.ReactNativeWebView = { postMessage: (data) => received.push(JSON.parse(data)) };
  return {
    received,
    send: (message: DocumentViewerAppMessage) => window.postMessage(message, "*"),
    init: (
      source: string,
      baseDir = "/repo/plans/doc",
      extra: Partial<Extract<DocumentViewerAppMessage, { type: "init" }>> = {},
    ) =>
      window.postMessage(
        {
          type: "init",
          protocol: 1,
          token: TOKEN,
          source,
          filePath: "plans/doc/plan.mdx",
          baseDir,
          cwd: "/repo",
          appearance: "dark",
          ...extra,
        } satisfies DocumentViewerAppMessage,
        "*",
      ),
    [Symbol.dispose]: () => {
      delete window.ReactNativeWebView;
    },
  };
}

const openViewer = async () => {
  const app = installApp();
  // The viewer is a page of its own with no router.
  const screen = await render(<DocumentViewerApp />, { router: false });
  await vi.waitFor(() => expect(app.received).toContainEqual({ type: "ready", protocol: 1 }));
  return { app, screen };
};

describe("document viewer page", () => {
  it("ignores a message that a frame inside the page posts", async () => {
    const { app, screen } = await openViewer();
    using _app = app;
    await using _screen = screen;
    app.init("# The real document\n\n[Out](https://example.com)\n");
    await expect.element(page.getByRole("heading", { name: "The real document" })).toBeVisible();
    const frame = document.createElement("iframe");
    document.body.append(frame);
    window.dispatchEvent(
      new MessageEvent("message", {
        source: frame.contentWindow,
        data: {
          type: "init",
          protocol: 1,
          token: "forged-token-0123456789",
          source: "# Forged\n",
          filePath: "x.mdx",
          baseDir: "/",
          appearance: "dark",
        },
      }),
    );
    frame.remove();
    // Had the page taken the forged init, the link would now carry the forged token.
    await page.getByRole("link", { name: "Out" }).click();
    expect(app.received.filter((message) => message.type === "link")).toEqual([
      { type: "link", token: TOKEN, href: "https://example.com" },
    ]);
    await expect.element(page.getByRole("heading", { name: "The real document" })).toBeVisible();
  });
});
