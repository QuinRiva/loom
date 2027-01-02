import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import { createContext, type MouseEvent } from "react";

import type { ExpandedImagePreview } from "./chat/ExpandedImagePreview"; // loom:

export interface ComposerContextActions {
  environmentId: EnvironmentId | null;
  cwd?: string | undefined;
  projectId?: ProjectId | undefined;
  expandImage: (imageId: string) => void;
  /** loom: opens an image the draft does not hold, for a pin's chip. */
  expandPreview?: (preview: ExpandedImagePreview) => void;
  expandVideo: (fileId: string) => void;
  openFile: (fileId: string) => void;
  retryFileUpload?: (fileId: string) => void;
  openMention: (path: string) => void;
  openPullRequest: (event: MouseEvent<HTMLElement>, url: string) => void;
}

export const ComposerContextActionsContext = createContext<ComposerContextActions>({
  environmentId: null,
  expandImage: () => {},
  expandVideo: () => {},
  openFile: () => {},
  openMention: () => {},
  openPullRequest: () => {},
});
