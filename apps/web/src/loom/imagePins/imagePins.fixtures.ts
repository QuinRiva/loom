import { ThreadId } from "@t3tools/contracts";
import { EnvironmentId } from "@t3tools/contracts";
import { page } from "vite-plus/test/browser";

import type { ExpandedImageItem } from "../../components/chat/ExpandedImagePreview";

const environmentId = EnvironmentId.make("environment:agent");
const threadId = ThreadId.make("thread:agent");

/** A 400 by 240 image the agent showed inline. */
export function agentImage(name: string): ExpandedImageItem {
  const canvas = document.createElement("canvas");
  canvas.width = 400;
  canvas.height = 240;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#8888aa";
  context.fillRect(0, 0, canvas.width, canvas.height);
  const src = canvas.toDataURL("image/png");
  const resource = { _tag: "media-file" as const, threadId, path: `/renders/${name}` };
  return {
    src,
    name,
    actionsSource: { kind: "image", name, src, asset: { environmentId, resource } },
  };
}

export const imageRegion = (name: string) =>
  page.getByRole("region", { name: `${name}, zoomable image` });
export const commentBox = () => page.getByRole("textbox", { name: "Comment on this spot" });
export const pinMarker = (number: number) =>
  page.getByRole("button", { name: new RegExp(`^Pin ${number}\\b`) });
