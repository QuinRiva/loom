import type { ThreadId } from "@t3tools/contracts/baseSchemas";
import type { OrchestrationV2ThreadShell } from "@t3tools/contracts/orchestrationV2";
import { describe, expect, it } from "vite-plus/test";

import type { MessagesTimelineRow } from "~/components/chat/MessagesTimeline.logic";

import { insertLoomTimelineRows, promotionReceiptRows } from "./loomTimelineRows";

const at = (minute: number) => `2026-11-04T12:${String(minute).padStart(2, "0")}:00.000Z`;
const message = (id: string, role: "user" | "assistant", minute: number) =>
  ({ kind: "message", id, createdAt: at(minute), message: { role } }) as MessagesTimelineRow;

describe("promotion receipts", () => {
  it("land under the promote turn's reply, before the next human message", () => {
    const query = {
      id: "query" as ThreadId,
      workstream: {
        forkFromThreadId: "author" as ThreadId,
        documentQuery: {
          promotions: [{ promotionId: "promotion:1", promotedAt: at(4), exchangeAt: at(1) }],
        },
      },
    } as unknown as OrchestrationV2ThreadShell;
    const timeline = [
      message("question", "user", 1),
      message("promote", "user", 3),
      message("reply", "assistant", 5),
    ];
    const ids = (rows: MessagesTimelineRow[]) => rows.map((row) => row.id);
    const receipts = promotionReceiptRows(query);
    expect(ids(insertLoomTimelineRows(timeline, receipts))).toEqual([
      "question",
      "promote",
      "reply",
      "loom-promotion:promotion:1",
    ]);
    expect(
      ids(insertLoomTimelineRows([...timeline, message("next", "user", 7)], receipts)),
    ).toEqual(["question", "promote", "reply", "loom-promotion:promotion:1", "next"]);
  });
});

describe("receipts spliced into a work log", () => {
  it("end it, so the row above stops drawing as continuing", () => {
    const work = (id: string, minute: number) =>
      ({
        kind: "work",
        id,
        createdAt: at(minute),
        continuesWorkLog: true,
      }) as unknown as MessagesTimelineRow;
    const receipt = { kind: "loom-handoff", id: "loom-handoff:x", createdAt: at(2) } as const;
    const rows = insertLoomTimelineRows(
      [work("tool-1", 1), { ...work("tool-2", 3), continuesWorkLog: false }],
      [receipt as unknown as Parameters<typeof insertLoomTimelineRows>[1][number]],
    );
    expect(rows.map((row) => [row.id, row.continuesWorkLog])).toEqual([
      ["tool-1", false],
      ["loom-handoff:x", undefined],
      ["tool-2", false],
    ]);
  });
});
