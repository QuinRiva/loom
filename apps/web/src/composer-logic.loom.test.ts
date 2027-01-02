import { describe, expect, it } from "vite-plus/test";

import {
  continueComposerTrigger,
  detectComposerTrigger,
  resolveActiveComposerTrigger,
} from "./composer-logic";

// loom: the `!` thread trigger spans spaces (DL-750), and lives only in the web wrappers.
describe("the ! thread trigger", () => {
  it("keeps spaces in the query back to its token-start !", () => {
    const text = "see !pull 9 qa";
    expect(detectComposerTrigger(text, text.length)).toEqual({
      kind: "thread",
      query: "pull 9 qa",
      rangeStart: "see ".length,
      rangeEnd: text.length,
    });
    expect(detectComposerTrigger("Hi! there", 9)).toBeNull();
    expect(detectComposerTrigger("!a\nnext line", 11)).toBeNull();
    expect(detectComposerTrigger("!pull #12", 9)?.kind).toBe("pull-request");
    expect(detectComposerTrigger("!pull @src", 10)?.kind).toBe("path");
  });

  it("stays open as it is typed, and hands an @ search to the file menu", () => {
    const type = (text: string, before: ReturnType<typeof detectComposerTrigger>) =>
      continueComposerTrigger({
        previous: { text: text.slice(0, -1), cursor: text.length - 1, trigger: before },
        text,
        cursor: text.length,
      });
    const typed = (text: string) =>
      Array.from(text).reduce<ReturnType<typeof detectComposerTrigger>>(
        (before, _, index) => type(text.slice(0, index + 1), before),
        null,
      );
    const open = typed("see !pull 9");
    expect(open).toMatchObject({ kind: "thread", query: "pull 9" });
    expect(resolveActiveComposerTrigger(open, "see !pull 9", 11)).toEqual(open);
    expect(typed("see !pull @My File")).toMatchObject({ kind: "path", query: "My File" });
  });
});
