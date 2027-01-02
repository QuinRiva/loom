import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { EnvironmentId, MessageId, ThreadId } from "@t3tools/contracts/baseSchemas";
import type { LoomImagePinTarget } from "@t3tools/contracts/composerContext.loom";
import {
  imagePinCommentFields,
  imagePinCopyImageId,
  imagePinTargetKey,
} from "@t3tools/shared/imagePins.loom";
import { ensureInlineContextReferences } from "@t3tools/client-runtime/composer-editor/inline-context-references";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { expect, it, vi } from "vite-plus/test";

import * as chatViewLogic from "../../components/ChatView.logic";
import { rewindToMessage } from "../../components/chat/chatViewSend";
import { useComposerDraftStore } from "../../composerDraftStore";
import {
  buildMessageContext,
  reviewCommentContextReference,
} from "../../lib/composerContextRecords";
import * as session from "../../state/session";
import type { ImagePinReviewCommentContext } from "../../reviewCommentContext";

const threadRef = scopeThreadRef(EnvironmentId.make("environment"), ThreadId.make("reverted"));

function pin(id: string, target: LoomImagePinTarget, number: number): ImagePinReviewCommentContext {
  return {
    kind: "image-pin",
    id,
    text: "Too thick",
    ...imagePinCommentFields({ target, imageName: "shot.png", number, x: 0.5, y: 0.5 }),
  };
}

it("reverting a pinned message drops its old copy and points its pin at the restored image", async () => {
  const store = useComposerDraftStore.getState();
  using _draft = { [Symbol.dispose]: () => store.clearComposerContent(threadRef) };
  const own: LoomImagePinTarget = { _tag: "message-image", imageId: "sent-image" };
  const page: LoomImagePinTarget = { _tag: "url", url: "https://example.com/shot.png" };
  // The draft already has a pin 1 on the web image.
  store.addReviewComment(threadRef, pin("held", page, 1));
  const pins = [pin("on-own", own, 1), pin("on-page", page, 1)];
  const image = (id: string, name: string) => ({
    type: "image" as const,
    id,
    name,
    mimeType: "image/png",
    sizeBytes: 3,
  });
  const attachments = [
    image("sent-image", "shot.png"),
    image(imagePinCopyImageId(imagePinTargetKey(own), "attempt"), "shot (pins).jpg"),
    image(imagePinCopyImageId(imagePinTargetKey(page), "attempt"), "shot 2 (pins).jpg"),
  ];
  const context = buildMessageContext({
    terminalContexts: [],
    previewAnnotations: [],
    reviewComments: pins,
    attachments: attachments.map((attachment) => ({
      attachment,
      attachmentId: `server-${attachment.name}`,
    })),
  });
  const requested: string[] = [];
  using _connection = vi
    .spyOn(session, "readPreparedConnection")
    .mockReturnValue({ httpBaseUrl: "http://localhost" } as never);
  using _reverted = vi.spyOn(chatViewLogic, "waitForRevertedMessage").mockResolvedValue([]);
  using _fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("png"));

  const result = await rewindToMessage({
    message: {
      id: MessageId.make("message"),
      role: "user",
      runId: null,
      streaming: false,
      createdAt: "2026-12-27T00:00:00.000Z",
      updatedAt: "2026-12-27T00:00:00.000Z",
      text: ensureInlineContextReferences("Look", pins.map(reviewCommentContextReference)).trim(),
      attachments: attachments.map((attachment) => ({
        ...attachment,
        id: `server-${attachment.name}`,
      })),
      context,
    },
    environmentId: threadRef.environmentId,
    routeThreadRef: threadRef,
    threadId: threadRef.threadId,
    turnCount: 1,
    restoreFiles: false,
    checkpoint: undefined,
    draftTarget: threadRef,
    composerHasPendingAttachments: false,
    createAssetUrl: async ({ input }) => {
      if (input.resource._tag === "attachment") requested.push(input.resource.attachmentId);
      return AsyncResult.success({ relativeUrl: "/file" }) as never;
    },
    revertThreadCheckpoint: async () => AsyncResult.success(undefined),
  });

  expect(result.error).toBeNull();
  expect(requested).toEqual(["server-shot.png"]);
  const draft = store.getComposerDraft(threadRef)!;
  expect(draft.images.map(({ name }) => name)).toEqual(["shot.png"]);
  const target: LoomImagePinTarget = { _tag: "message-image", imageId: draft.images[0]!.id };
  expect(target.imageId).not.toBe("sent-image");
  expect(draft.reviewComments).toMatchObject([
    { id: "held", number: 1 },
    { id: "on-own", number: 1, target, sectionId: `image-pin:${imagePinTargetKey(target)}` },
    { id: "on-page", number: 2, rangeLabel: "pin 2" },
  ]);
  expect(draft.prompt).toContain("shot.png pin 2");
});
