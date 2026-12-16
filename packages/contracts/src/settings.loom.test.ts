import { describe, expect, it } from "vite-plus/test";
import * as Schema from "effect/Schema";

import { ProviderDriverKind } from "./providerInstance.ts";
import { resolveProviderInstanceEnabled, ServerSettings } from "./settings.ts";

const decodeServerSettings = Schema.decodeUnknownSync(ServerSettings);

// upstream's limit recovery is Loom's park-and-resume, so it is on unless opted out (P3-11).
describe("ServerSettings limited-thread auto-resume", () => {
  it("defaults auto-resume on for loom", () => {
    expect(decodeServerSettings({}).autoResumeLimitedThreads).toBe(true);
    expect(decodeServerSettings({ autoResumeLimitedThreads: false }).autoResumeLimitedThreads).toBe(
      false,
    );
  });
});

// Pi-first (DL-84).
describe("provider enabled defaults", () => {
  it("enables pi by default", () => {
    expect(
      resolveProviderInstanceEnabled({ driver: ProviderDriverKind.make("pi"), config: {} }),
    ).toBe(true);
  });
});
