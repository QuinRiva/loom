import { resolveMediaSource } from "@t3tools/client-runtime/media-source";
import { resolveViewedImageAsset } from "@t3tools/client-runtime/work-log/presentation";
import type { AssetResource } from "@t3tools/contracts/assets";
import { EnvironmentId, ThreadId, TurnItemId } from "@t3tools/contracts/baseSchemas";
import { imagePinTargetKey } from "@t3tools/shared/imagePins.loom";
import { expect, it } from "vite-plus/test";

import { imagePinName, imagePinTarget } from "./imagePinTarget";

const threadId = ThreadId.make("thread:agent");
const item = (resource: AssetResource) => ({
  src: "https://host/api/assets/token/front.png",
  name: "front.png",
  actionsSource: {
    kind: "image" as const,
    name: "front.png",
    src: null,
    asset: { environmentId: EnvironmentId.make("environment:agent"), resource },
  },
});

it("keeps only the identity of an asset, so the same image gives the same target", () => {
  expect(
    imagePinTarget(
      item({
        _tag: "media-file",
        threadId,
        path: "/a.png",
        hostOnly: true,
        disposition: "attachment",
      }),
    ),
  ).toEqual({ _tag: "media-file", threadId, path: "/a.png", hostOnly: true });
  expect(
    imagePinTarget(item({ _tag: "attachment", attachmentId: "a", fileName: "a.png" })),
  ).toEqual({ _tag: "attachment", attachmentId: "a" });
  const output = {
    _tag: "tool-output-image" as const,
    threadId,
    itemId: TurnItemId.make("item:1"),
    index: 2,
  };
  expect(imagePinTarget(item(output))).toEqual(output);
});

it.each(["renders/front.png", "./renders/front.png", "/repo/renders/front.png"])(
  "gives a reply's %s and the tool row that read the file one key",
  (source) => {
    const from = { threadId, workspaceRoot: "/repo" };
    const reply = resolveMediaSource(source, from);
    const toolRow = resolveViewedImageAsset("/repo/renders/front.png", from);
    if (reply?.access !== "environment" || !toolRow) throw new Error("The file did not resolve.");
    const [inReply, inToolRow] = [reply.resource, toolRow.resource].map((resource) =>
      imagePinTarget(item(resource))!,
    );
    expect(imagePinTargetKey(inReply!)).toBe(imagePinTargetKey(inToolRow!));
  },
);

it("names your own attachment by id, except while its message is still being sent", () => {
  const own = (src: string, draft: boolean) =>
    imagePinTarget({ src, name: "shot.png", attachment: { id: "shot", draft } });
  expect(own("blob:local", true)).toEqual({ _tag: "message-image", imageId: "shot" });
  expect(own("https://host/api/assets/token/shot.png", false)).toEqual({
    _tag: "attachment",
    attachmentId: "shot",
  });
  expect(own("blob:local", false)).toBeNull();
});

it("calls an image shown without alt text by its file name, and keeps a name it was given", () => {
  const file = { _tag: "media-file" as const, threadId, path: "/repo/renders/front.png" };
  const page = { _tag: "url" as const, url: "https://example.com/a/side%20view.png?v=2" };
  const called = (name: string, target: Parameters<typeof imagePinName>[1]) =>
    imagePinName({ src: "https://host/a", name }, target);
  expect(called("image", file)).toBe("front.png");
  expect(called(" ", page)).toBe("side view.png");
  expect(called("Front view", file)).toBe("Front view");
  expect(called("image", { _tag: "url", url: "https://example.com/" })).toBe("image");
  expect(called("image", { _tag: "attachment", attachmentId: "a" })).toBe("image");
});

it("names a web image by URL and gives an image with no lasting identity no target", () => {
  const web = (originalUrl: string) => ({ src: originalUrl, name: "image", originalUrl });
  expect(imagePinTarget(web("https://example.com/a.png"))).toEqual({
    _tag: "url",
    url: "https://example.com/a.png",
  });
  expect(imagePinTarget(web(`https://example.com/${"a".repeat(2_048)}`))).toBeNull();
  expect(imagePinTarget({ src: "data:image/png;base64,AAAA", name: "image" })).toBeNull();
  expect(imagePinTarget({ ...web("https://example.com/a.mp4"), type: "video" })).toBeNull();
  expect(
    imagePinTarget({
      ...item({ _tag: "draft-workspace-file", cwd: "/repo", path: "/a.png" }),
      originalUrl: "https://example.com/a.png",
    }),
  ).toBeNull();
});
