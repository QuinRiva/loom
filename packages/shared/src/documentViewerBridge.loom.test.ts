import { describe, expect, it } from "vite-plus/test";

import { acceptDocumentViewerPageMessage } from "./documentViewerBridge.loom.ts";

const token = "0123456789abcdef-token";
const accept = (message: unknown) =>
  acceptDocumentViewerPageMessage(JSON.stringify(message), token);

// A document's <Prototype> frame can reach the app's message channel on Android but never
// sees the token, so everything it can post must be dropped except a harmless `ready`.
describe("acceptDocumentViewerPageMessage", () => {
  it("drops a message with no token or another load's token", () => {
    expect(accept({ type: "link", href: "https://example.com" })).toBeNull();
    expect(
      accept({ type: "image-request", token: "another-load-token-0000", id: 1, path: "/x.png" }),
    ).toBeNull();
  });
});
