import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import type { RefObject } from "react";

import type { ChatComposerHandle } from "../../components/chat/ChatComposer";
import type { ComposerThreadTarget } from "../../composerDraftStore";

/** The composer that pins in the full-screen view write to. No host, no pins. */
export interface ImagePinHost {
  readonly draftTarget: ComposerThreadTarget;
  readonly environmentId: EnvironmentId;
  readonly projectId: ProjectId | undefined;
  readonly composerRef: RefObject<ChatComposerHandle | null>;
  /** False while an agent question is open: a send there answers it and leaves the pin behind. */
  readonly canSend: boolean;
}
