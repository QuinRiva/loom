import { EnvironmentId, ThreadId, TurnItemId } from "@t3tools/contracts/baseSchemas";
import type { LoomImagePinTarget } from "@t3tools/contracts/composerContext.loom";
import { expect, it } from "vite-plus/test";

import { imagePinTarget } from "./imagePinTarget";
import { imagePinPreview } from "./openImagePin";

const threadId = ThreadId.make("thread:agent");

it.each<LoomImagePinTarget>([
  { _tag: "attachment", attachmentId: "shot" },
  { _tag: "media-file", threadId, path: "/repo/renders/front.png", hostOnly: true },
  { _tag: "workspace-file", threadId, path: "renders/front.png" },
  { _tag: "tool-output-image", threadId, itemId: TurnItemId.make("item:1"), index: 0 },
  { _tag: "url", url: "https://example.com/front.png" },
])("reopens a $_tag image under the target its pins are on", (target) => {
  const preview = imagePinPreview(
    { target, imageName: "front.png" },
    {
      environmentId: EnvironmentId.make("environment:agent"),
      src: target._tag === "url" ? target.url : "https://host/api/assets/token/front.png",
      workspaceRoot: "/repo",
    },
  );
  expect(imagePinTarget(preview.images[0]!)).toEqual(target);
});
