import { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import { describe, expect, it } from "vite-plus/test";

import { threadLinkContextReferences } from "./composerContextReferences.ts";
import {
  formatHostedThreadLink,
  hasThreadLinks,
  hostedThreadLink,
  parseThreadLinkHref,
  replaceThreadLinks,
  setPageThreadLinkOrigin,
} from "./threadLinks.ts";

const page = "https://loom.example.ts.net";
const ref = { environmentId: EnvironmentId.make("env-1"), threadId: ThreadId.make("thread:a.1") };
const linked = (markdown: string) =>
  replaceThreadLinks(markdown, (link) => `{${link.environmentId}/${link.threadId}}`);

describe("the web page's own origin", () => {
  it("reads links copied on the registered origin back as thread links, and only that origin", () => {
    const href = hostedThreadLink(ref, page);
    expect(parseThreadLinkHref(href)).toBeNull();

    setPageThreadLinkOrigin(`${page}/`);
    try {
      expect(parseThreadLinkHref(href)).toEqual({ ...ref, hosted: true });
      expect(hasThreadLinks(`see ${href}`)).toBe(true);
      expect(linked(`see ${href}.`)).toBe("see {env-1/thread:a.1}.");
      // Upstream's bare-link look-ahead holds on this origin: a sentence's "?" is not the link's.
      expect(linked(`did you check ${href}?`)).toBe("did you check {env-1/thread:a.1}?");
      expect(linked(formatHostedThreadLink(ref, "Title", page))).toBe("{env-1/thread:a.1}");
      expect(linked(`<${href}>`)).toBe("{env-1/thread:a.1}");
      // Pasted as plain text, as from Slack, it becomes a chip.
      expect(threadLinkContextReferences(href, [], () => "Title").records).toMatchObject([ref]);
      expect(linked(`\`${href}\``)).toBe(`\`${href}\``);
      expect(parseThreadLinkHref(hostedThreadLink(ref))).toEqual({ ...ref, hosted: true });

      for (const other of [
        "http://loom.example.ts.net",
        "https://loom.example.ts.net:8443",
        "https://loom.example.ts.net.evil.com",
        "https://example.com",
      ]) {
        const elsewhere = hostedThreadLink(ref, other);
        expect(parseThreadLinkHref(elsewhere)).toBeNull();
        expect(linked(`see ${elsewhere} and [x](${elsewhere})`)).toBe(
          `see ${elsewhere} and [x](${elsewhere})`,
        );
      }
      expect(linked(`${page}/other/threads/env-1/t`)).toBe(`${page}/other/threads/env-1/t`);
    } finally {
      setPageThreadLinkOrigin(null);
    }
    expect(parseThreadLinkHref(href)).toBeNull();
  });
});
