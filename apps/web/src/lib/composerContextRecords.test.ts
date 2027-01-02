import { EnvironmentId, MessageId, ThreadId } from "@t3tools/contracts/baseSchemas";
import {
  OrchestrationMessageContext,
  ReviewCommentContextRecord, // loom: the mdx-anchor wire case
  type PreviewAnnotationContextRecord,
} from "@t3tools/contracts/composerContext";
import type { PreviewAnnotationPayload } from "@t3tools/contracts/ipc";
import * as Schema from "effect/Schema";
import { projectComposerContextForProvider } from "@t3tools/shared/composerContextReferences";
import {
  imagePinCloseUpsImageId,
  imagePinCommentFields,
  imagePinCopyImageId,
  imagePinTargetKey,
} from "@t3tools/shared/imagePins.loom"; // loom: image-pin block
import { formatInlineContextReference } from "@t3tools/client-runtime/composer-editor/inline-context-references"; // loom:
import { describe, expect, it } from "vite-plus/test";

import {
  buildMessageContext,
  previewAnnotationContextRecord,
  previewAnnotationFromRecord,
  previewAnnotationTargetText,
  resolveUserMessageContext,
  selectedMessageContextFragment,
  reviewCommentContextRecord,
  reviewCommentContextReference, // loom: mdx-anchor block
  reviewCommentFromRecord, // loom: mdx-anchor block
  terminalContextRecord,
  uploadedAttachmentContextRecord,
} from "./composerContextRecords";
import { mSource } from "gt-react";

const decodeMessageContext = Schema.decodeUnknownSync(OrchestrationMessageContext);
const decodeReviewCommentRecord = Schema.decodeUnknownSync(ReviewCommentContextRecord); // loom:

const annotation: PreviewAnnotationPayload = {
  id: "ann_1",
  pageUrl: "http://localhost:3000/checkout",
  pageTitle: "Checkout",
  comment: "  Make this   bigger ",
  elements: [
    {
      id: "el_1",
      rect: { x: 0, y: 0, width: 10, height: 10 },
      element: {
        pageUrl: "http://localhost:3000/checkout",
        pageTitle: "Checkout",
        tagName: "BUTTON",
        selector: "#pay",
        htmlPreview: '<button id="pay">Pay</button>',
        componentName: "Button",
        source: null,
        stack: [],
        styles: "color: red;",
        pickedAt: "2026-01-01T00:00:00.000Z",
      },
    },
  ],
  regions: [],
  strokes: [],
  styleChanges: [
    { targetId: "el_1", selector: "#pay", property: "font-size", previousValue: "", value: "20px" },
  ],
  screenshot: null,
  createdAt: "2026-01-01T00:00:00.000Z",
};

describe("composerContextRecords", () => {
  it("copies only ready or persisted server-side attachment IDs", () => {
    const environmentId = EnvironmentId.make("env");
    const image = {
      type: "image" as const,
      id: "local-image",
      name: "shot.png",
      mimeType: "image/png",
      sizeBytes: 1,
      file: new File(["x"], "shot.png"),
      previewUrl: "blob:shot",
    };
    expect(uploadedAttachmentContextRecord(image, undefined)).toBeNull();
    expect(
      uploadedAttachmentContextRecord(image, { status: "uploading", environmentId, progress: 0.5 }),
    ).toBeNull();
    expect(
      uploadedAttachmentContextRecord(image, {
        status: "failed",
        environmentId,
        reason: "offline",
        attachmentId: "unfinished",
      }),
    ).toBeNull();
    expect(
      uploadedAttachmentContextRecord(image, {
        status: "ready",
        environmentId,
        attachmentId: "uploaded-image",
      }),
    ).toMatchObject({ attachmentId: "uploaded-image", contextId: "image_local-image" });
    const file = {
      type: "file" as const,
      id: "local-file",
      name: "notes.txt",
      mimeType: "text/plain",
      sizeBytes: 1,
      file: null,
    };
    expect(uploadedAttachmentContextRecord(file, undefined)).toBeNull();
    expect(
      uploadedAttachmentContextRecord(
        { ...file, uploadedAttachmentId: "persisted-file", uploadEnvironmentId: environmentId },
        undefined,
      ),
    ).toMatchObject({ attachmentId: "persisted-file", contextId: "file_local-file" });
  });
  it("scopes colliding producer ids and links the annotation to its screenshot record", () => {
    const id = "same.id:1";
    const context = buildMessageContext({
      terminalContexts: [
        {
          id,
          threadId: ThreadId.make("t1"),
          terminalId: "default",
          terminalLabel: "Terminal",
          lineStart: 1,
          lineEnd: 1,
          text: "output",
          createdAt: "2026-01-01T00:00:00.000Z",
        },
      ],
      reviewComments: [
        {
          id,
          sectionId: "s",
          sectionTitle: "Review",
          filePath: "file.ts",
          startIndex: 0,
          endIndex: 0,
          kind: "line" as const,
          rangeLabel: "L1",
          text: "Review",
          diff: "",
        },
      ],
      previewAnnotations: [{ ...annotation, id }],
      attachments: [
        {
          attachment: {
            type: "image",
            id,
            name: "shot.png",
            mimeType: "image/png",
            sizeBytes: 1,
            file: new File(["x"], "shot.png"),
            previewUrl: "blob:shot",
          },
          attachmentId: "uploaded-image",
        },
        {
          attachment: {
            type: "file",
            id,
            name: "file.txt",
            mimeType: "text/plain",
            sizeBytes: 1,
            file: null,
          },
          attachmentId: "uploaded-file",
        },
      ],
    })!;
    expect(decodeMessageContext(context).records).toHaveLength(5);
    const preview = context.records.find((record) => record.kind === "preview-annotation");
    const image = context.records.find((record) => record.kind === "image");
    expect(preview).toMatchObject({ screenshotContextId: image!.contextId });
    expect(image).toMatchObject({ attachmentId: "uploaded-image" });
  });

  it("restores multiple edits on one target without parsing display strings", () => {
    const styleChanges = [
      ...annotation.styleChanges,
      {
        targetId: "el_1",
        selector: "#pay",
        property: "content",
        previousValue: "a → b",
        value: "first\nsecond → third",
      },
    ];
    const restored = previewAnnotationFromRecord(
      previewAnnotationContextRecord({ ...annotation, styleChanges }),
    );
    expect(restored.styleChanges).toEqual(styleChanges);
    expect(restored.elements[0]?.id).toBe("el_1");
  });

  it.each([
    ["a joined emoji", "\u{1F469}\u200D\u{1F4BB}"],
    ["combining marks", "e\u0301\u0302"],
  ])("drops %s that would cross the annotation label limit whole", (_name, cluster) => {
    const prefix = "a".repeat(45);
    const record = previewAnnotationContextRecord({
      ...annotation,
      comment: `${prefix}${cluster} and make the button bigger`,
    });
    expect(record.label).toBe(`${prefix}…`);
  });

  it("keeps an annotation whose element metadata exceeds the contract limits", () => {
    const longSelector = `body > ${"div:nth-child(1) > ".repeat(120)}button`;
    const longTagName = `custom-${"x".repeat(260)}`;
    const longFileName = `/repo/${"f".repeat(2_100)}.tsx`;
    const longStyleValue = "8px ".repeat(2_100);
    const record = previewAnnotationContextRecord({
      ...annotation,
      elements: annotation.elements.map((target) => ({
        ...target,
        element: {
          ...target.element,
          tagName: longTagName,
          selector: longSelector,
          componentName: longSelector,
          source: {
            functionName: "Button",
            fileName: longFileName,
            lineNumber: -1,
            columnNumber: 1.5,
          },
        },
      })),
      styleChanges: annotation.styleChanges.map((change) => ({
        ...change,
        selector: longSelector,
        previousValue: longStyleValue,
        value: longStyleValue,
      })),
    });

    expect(decodeMessageContext({ version: 1, records: [record] }).records).toEqual([record]);
    expect(record.elements?.[0]).toMatchObject({
      tagName: `${longTagName.slice(0, 254)}…`,
      selector: `${longSelector.slice(0, 2_047)}…`,
      componentName: `${longSelector.slice(0, 2_047)}…`,
      source: {
        functionName: "Button",
        fileName: `${longFileName.slice(0, 2_047)}…`,
        lineNumber: null,
        columnNumber: null,
      },
    });
    expect(record.styleChangeDetails?.[0]?.selector).toBe(`${longSelector.slice(0, 2_047)}…`);
    const clampedStyleValue = `${longStyleValue.slice(0, 7_999)}…`;
    expect(record.styleChangeDetails?.[0]).toMatchObject({
      previousValue: clampedStyleValue,
      value: clampedStyleValue,
    });
    expect(record.styleChanges[0]).toBe(`font-size: ${longStyleValue.slice(0, 2_036)}…`);
  });

  it("keeps an annotation with more selected elements and style changes than a record holds", () => {
    // Each Region drag adds up to 20 elements to the selection, so three drags pass 50.
    const elements = Array.from({ length: 60 }, (_, index) => ({
      ...annotation.elements[0]!,
      id: `el_${index}`,
    }));
    const styleChanges = elements.flatMap((target) =>
      ["font-size", "color", "padding", "margin"].map((property) => ({
        targetId: target.id,
        selector: "#pay",
        property,
        previousValue: "",
        value: "1px",
      })),
    );
    const record = previewAnnotationContextRecord({ ...annotation, elements, styleChanges });

    expect(decodeMessageContext({ version: 1, records: [record] }).records).toEqual([record]);
    expect(record.elementIds).toHaveLength(50);
    expect(record.elementIds?.[49]).toBe("el_49");
  });

  it("clamps oversized review and terminal selections so the records still encode", () => {
    const build = (diffLength: number) =>
      reviewCommentContextRecord({
        id: "rc-big",
        sectionId: "file:a/b.ts",
        sectionTitle: "File comment",
        filePath: "a/b.ts",
        startIndex: 0,
        endIndex: 1,
        kind: "line" as const,
        rangeLabel: "L1",
        text: "Why?",
        diff: "d".repeat(diffLength),
      });

    const atLimit = build(32_000);
    expect(atLimit.diff).toHaveLength(32_000);
    const overLimit = build(32_001);
    expect(overLimit.diff.length).toBeLessThanOrEqual(32_000);
    expect(overLimit.diff.endsWith("… truncated …")).toBe(true);
    expect(() => decodeMessageContext({ version: 1, records: [atLimit] })).not.toThrow();
    expect(() => decodeMessageContext({ version: 1, records: [overLimit] })).not.toThrow();

    const terminal = terminalContextRecord({
      id: "term-big",
      threadId: ThreadId.make("t"),
      createdAt: "2026-01-01T00:00:00.000Z",
      terminalId: "default",
      terminalLabel: "Terminal 1",
      lineStart: 1,
      lineEnd: 2_000,
      text: `${"t".repeat(63_985)}${"😀".repeat(8)}`,
    });
    expect(terminal.text).toBe(`${"t".repeat(63_985)}\n… truncated …`);
    expect(decodeMessageContext({ version: 1, records: [terminal] }).records).toMatchObject([
      { kind: "terminal", text: terminal.text },
    ]);
  });

  it("keeps marked regions and drawings that older messages list only in their summary", () => {
    const targetText = (targetSummary: string) =>
      previewAnnotationTargetText({ targetSummary }, mSource);
    expect(targetText("1 selected element, 2 marked regions, 3 drawings.")).toBe(
      "1 selected element, 2 marked regions, 3 drawings",
    );
    expect(targetText("1 marked region, 1 drawing.")).toBe("1 marked region, 1 drawing");

    const { elements: _e, elementIds: _ids, ...older } = previewAnnotationContextRecord(annotation);
    const pasted = (fields: Partial<PreviewAnnotationContextRecord>) =>
      previewAnnotationContextRecord(previewAnnotationFromRecord({ ...older, ...fields }))
        .targetSummary;
    expect(pasted({ targetSummary: "1 selected element, 2 marked regions, 3 drawings." })).toBe(
      "2 marked regions, 3 drawings",
    );
    expect(
      pasted({ targetSummary: `${"9".repeat(400)} marked regions`, strokeCount: 2 ** 31 }),
    ).toBe("500 marked regions, 500 drawings");
  });

  it("resolves structured context directly and upgrades legacy text otherwise", () => {
    const structured = resolveUserMessageContext({
      text: "hi [b.ts L4](t3-context://v1/review-comment/rc-1)",
      context: {
        version: 1,
        records: [
          reviewCommentContextRecord({
            id: "rc-1",
            sectionId: "s",
            sectionTitle: "t",
            filePath: "a/b.ts",
            startIndex: 3,
            endIndex: 3,
            kind: "line" as const,
            rangeLabel: "L4",
            text: "",
            diff: "",
          }),
        ],
      },
    });
    expect(structured.recordsById.get("review-comment_rc-1")?.kind).toBe("review-comment");
    const legacy = resolveUserMessageContext({
      text: "hi\n\n<terminal_context>\n- T line 1:\n  1 | x\n</terminal_context>",
    });
    expect(legacy.text).toBe("hi\n\n[T line 1](t3-context://v1/terminal/legacy_terminal_1)");
    expect(legacy.recordsById.get("legacy_terminal_1")?.kind).toBe("terminal");
  });
});

describe("producer ids that do not fit the grammar", () => {
  it("folds review comment ids and keeps the raw id in the draft shape", () => {
    const record = reviewCommentContextRecord({
      id: "pull-request-finding:42",
      sectionId: "s",
      sectionTitle: "t",
      filePath: "a/b.ts",
      startIndex: 0,
      endIndex: 0,
      kind: "line" as const,
      rangeLabel: "L1",
      text: "",
      diff: "",
    });
    expect(record.contextId).toMatch(/^review-comment_pull-request-finding-42-[0-9a-f]{16}$/);
    expect(
      resolveUserMessageContext({
        text: `[b.ts L1](t3-context://v1/review-comment/${record.contextId})`,
        context: { version: 1, records: [record] },
      }).recordsById.has(record.contextId),
    ).toBe(true);
  });
});

// loom: the whole point of an MDX-plan annotation is that the agent reads the
// answer. A merge once left this variant out of the records array, so every
// answer reached the provider as `unavailable="true"` / the chip alone.
describe("mdx-anchor review comments", () => {
  const comment = {
    kind: "mdx-anchor" as const,
    id: "mdx-question:plans/faster-deploy/plan.mdx:durability",
    sectionId: "plan-block-12",
    sectionTitle: "Open questions",
    filePath: "plans/faster-deploy/plan.mdx",
    rangeLabel: "answer: durability",
    text: 'Q: How durable must the snapshot be? \u2192 chose: "Best effort"',
    anchor: {
      anchorKind: "visual" as const,
      blockType: "question-form",
      sectionTitle: "Open questions",
    },
    quotedText: "How durable must the snapshot be?",
  };

  it("reaches the provider with the selection, through the wire schema", () => {
    const context = buildMessageContext({
      terminalContexts: [],
      reviewComments: [comment],
      previewAnnotations: [],
    });
    const record = decodeMessageContext(context).records[0]!;
    const projected = projectComposerContextForProvider({
      text: formatInlineContextReference(reviewCommentContextReference(comment)),
      records: [record],
    });

    expect(projected).not.toContain("unavailable");
    expect(projected).toContain('chose: "Best effort"');
    expect(projected).toContain("How durable must the snapshot be?");
    expect(projected).toContain("Block type: question-form");
  });

  it("round-trips back into the mdx-anchor draft shape on paste", () => {
    // The id is a folded producer id, as for the line variant; everything else is lossless.
    const { id: _id, ...rest } = comment;
    expect(reviewCommentFromRecord(reviewCommentContextRecord(comment))).toMatchObject(rest);
  });

  it("keeps a text anchor whole through the wire schema", () => {
    const { id: _id, ...textComment } = {
      ...comment,
      anchor: {
        anchorKind: "text" as const,
        textQuote: "rotating secret",
        contextBefore: "uses a ",
        contextAfter: " for auth",
        sectionId: "section:data-model",
        sectionTitle: "Data model",
        blockType: "DataModel",
        ambiguous: true,
        mentions: [{ email: "a@b.co", label: "Ana", role: "pm" }],
        x: 12,
        y: 34,
      },
      quotedText: "the rotating secret used by the worker",
    };
    const context = buildMessageContext({
      terminalContexts: [],
      reviewComments: [{ id: comment.id, ...textComment }],
      previewAnnotations: [],
    });
    const [record] = decodeMessageContext(context).records;
    expect(reviewCommentFromRecord(decodeReviewCommentRecord(record))).toEqual({
      id: expect.any(String),
      ...textComment,
    });
  });
});

// loom: a pin on an image is the third review-comment variant.
describe("image-pin review comments", () => {
  const target = {
    _tag: "media-file" as const,
    threadId: ThreadId.make("thread-1"),
    path: "renders/render-front.png",
  };
  const pinComment = (number: number, closeUp?: true) => ({
    kind: "image-pin" as const,
    id: `image-pin-${number}`,
    text: `Note ${number}`,
    ...imagePinCommentFields({
      target,
      imageName: "render-front.png",
      number,
      x: 0.25,
      y: 0.5,
      ...(closeUp ? { closeUp } : {}),
    }),
  });
  const image = (id: string, name: string) => ({
    attachment: {
      type: "image" as const,
      id,
      name,
      mimeType: "image/jpeg",
      sizeBytes: 1,
      previewUrl: "",
    },
    attachmentId: `uploaded-${id}`,
  });

  it("names the copies sent with it, the close-ups only for a pin that has a tile", () => {
    const key = imagePinTargetKey(target);
    const comments = [pinComment(1, true), pinComment(2)];
    const context = decodeMessageContext(
      buildMessageContext({
        terminalContexts: [],
        reviewComments: comments,
        previewAnnotations: [],
        attachments: [
          image(imagePinCopyImageId(key, "a1"), "render-front (pins).jpg"),
          image(imagePinCloseUpsImageId(key, "a1"), "render-front (pin close-ups).jpg"),
        ],
      }),
    );
    const projected = projectComposerContextForProvider({
      text: comments
        .map((comment) => formatInlineContextReference(reviewCommentContextReference(comment)))
        .join(" "),
      records: context.records,
    });
    expect(projected).toContain("[Image pin: render-front.png pin 1; ref=");
    expect(projected.match(/^marked copy: render-front \(pins\)\.jpg /gm)).toHaveLength(2);
    expect(projected.match(/^close-up: .*/gm)).toEqual([
      "close-up: render-front (pin close-ups).jpg (attached). The tile labelled 1 shows the original at full size, centred on the spot.",
    ]);

    // Back in a draft the pins are as they were: a copy's id stays with the message it was sent in.
    expect(
      context.records
        .slice(0, 2)
        .map((record) => reviewCommentFromRecord(decodeReviewCommentRecord(record))),
    ).toEqual(comments);
  });
});

describe("selectedMessageContextFragment", () => {
  const terminal = terminalContextRecord({
    id: "term-1",
    threadId: ThreadId.make("t"),
    createdAt: "2026-01-01T00:00:00.000Z",
    terminalId: "default",
    terminalLabel: "Terminal 1",
    lineStart: 1,
    lineEnd: 1,
    text: "A",
  });
  const review = reviewCommentContextRecord({
    id: "rc-1",
    sectionId: "s",
    sectionTitle: "t",
    filePath: "a/b.ts",
    startIndex: 3,
    endIndex: 3,
    kind: "line" as const,
    rangeLabel: "L4",
    text: "",
    diff: "",
  });
  const input = {
    records: [terminal, review],
    environmentId: EnvironmentId.make("env"),
    threadId: ThreadId.make("t"),
    messageId: MessageId.make("msg-1"),
  };

  it("carries only records for chips inside the selection", () => {
    const fragment = selectedMessageContextFragment({
      ...input,
      markdown: `see [b.ts L4](t3-context://v1/review-comment/${review.contextId})`,
    });

    expect(fragment).toContain(review.contextId);
    expect(fragment).not.toContain(terminal.contextId);
  });
});
