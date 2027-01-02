import { RegistryContext } from "@effect/atom-react";
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { AuthOrchestrationOperateScope, type AuthSessionState } from "@t3tools/contracts/auth";
import { EnvironmentId, RuntimeRequestId, ThreadId } from "@t3tools/contracts/baseSchemas";
import { ProviderDriverKind, ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import type { ServerProvider } from "@t3tools/contracts/server";
import { DEFAULT_UNIFIED_SETTINGS } from "@t3tools/contracts/settings";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as Atom from "effect/reactivity/Atom";
import { useRef } from "react";
import { expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import "~/index.css";
import { act, render } from "../../../test/render";
import {
  ChatComposer,
  type ChatComposerHandle,
  type ChatComposerProps,
} from "../../components/chat/ChatComposer";
import {
  ExpandedImageDialogHost,
  openExpandedImagePreview,
} from "../../components/chat/ExpandedImageDialog";
import { holdComposerSend } from "../../components/chat/preparingComposerImages";
import { toastManager } from "../../components/ui/toast";
import { type ComposerImageAttachment, useComposerDraftStore } from "../../composerDraftStore";
import { randomUUID } from "../../lib/utils";
import { appAtomRegistry } from "../../rpc/atomRegistry";
import { environmentSession } from "../../state/session";
import { agentImage, commentBox, imageRegion } from "./imagePins.fixtures";
import { stageImagePinCopies } from "./stageImagePinCopies";

const environmentId = EnvironmentId.make("environment:pin-send");
const threadRef = scopeThreadRef(environmentId, ThreadId.make("thread:pin-send"));
const instanceId = ProviderInstanceId.make("pi");
const provider: ServerProvider = {
  instanceId,
  driver: ProviderDriverKind.make("pi"),
  enabled: true,
  installed: true,
  version: "1.0.0",
  status: "ready",
  auth: { status: "authenticated" },
  checkedAt: "2026-12-27T00:00:00Z",
  models: [{ slug: "opus", name: "Opus", isCustom: false, capabilities: null }],
  skills: [],
  slashCommands: [],
};
const question: ChatComposerProps["pendingUserInputs"][number] = {
  requestId: RuntimeRequestId.make("request"),
  createdAt: "2026-12-27T00:00:00.000Z",
  questions: [
    {
      id: "question",
      header: "Question",
      question: "Which door?",
      options: [],
      multiSelect: false,
    },
  ],
  responseCapability: "live",
  dismissible: false,
  blocking: true,
};
const session = Atom.make(
  AsyncResult.success({
    authenticated: true,
    scopes: [AuthOrchestrationOperateScope],
    auth: {
      policy: "remote-reachable",
      bootstrapMethods: ["one-time-token"],
      sessionMethods: ["bearer-access-token"],
      sessionCookieName: "t3_session",
    },
  } as const satisfies AuthSessionState),
);
const none = () => {};
const draft = () => useComposerDraftStore.getState().getComposerDraft(threadRef);

/** The composer and the view as ChatView mounts them, on an interrupted thread. */
function InterruptedChat(props: {
  threadKey: string;
  onSend: (context: ReturnType<ChatComposerHandle["getSendContext"]>) => unknown;
  onResume: () => void;
  pendingUserInputs: ChatComposerProps["pendingUserInputs"];
}) {
  const composerRef = useRef<ChatComposerHandle | null>(null);
  const promptRef = useRef("");
  const imagesRef = useRef<ComposerImageAttachment[]>([]);
  return (
    <RegistryContext value={appAtomRegistry}>
      <ChatComposer
        embedded={false}
        composerRef={composerRef}
        composerDraftTarget={threadRef}
        environmentId={environmentId}
        canOperateThread
        attachmentUploadsCapabilityKnown
        supportsAttachmentUploads
        supportsQuestionAttachments
        maxFileAttachmentBytes={null}
        routeKind="server"
        routeThreadRef={threadRef}
        draftId={null}
        multipleModelSelections={null}
        supportsMultipleModels={false}
        onMultipleModelSelectionsChange={none}
        activeThreadId={threadRef.threadId}
        activeThread={undefined}
        activeThreadRuns={[]}
        readPromptHistory={() => ({ entries: [] }) as never}
        forceExpandedOnMobile={false}
        projectSelectionRequired={false}
        phase="ready"
        canInterrupt={false}
        isSendBusy={false}
        canResume
        sendDisabledReason={null}
        isPreparingWorktree={false}
        canSteer={false}
        bannerItems={[]}
        resumeCompactionTokens={null}
        keepFullHistory={false}
        onToggleKeepFullHistory={none}
        environmentUnavailable={null}
        activePendingApproval={null}
        pendingApprovals={[]}
        onHeldRequestIdsChange={none}
        pendingUserInputs={props.pendingUserInputs}
        activePendingIsResponding={false}
        respondingRequestIds={[]}
        runtimeMode="full-access"
        lockedProvider={null}
        providerStatuses={[provider]}
        providerCatalogKnown
        activeProjectDefaultModelSelection={{ instanceId, model: "opus" }}
        activeThreadModelSelection={{ instanceId, model: "opus" }}
        activeProjectId={null}
        compactThreadUnavailable={false}
        compactDisabled
        compactDisabledReason=""
        activeContextWindow={null}
        reserveContextWindowMeter={false}
        resolvedTheme="light"
        settings={DEFAULT_UNIFIED_SETTINGS}
        keybindings={[]}
        getShortcutContext={() => ({}) as never}
        terminalOpen={false}
        gitCwd={null}
        pullRequestProjectId={null}
        pullRequestRepository={null}
        threadPullRequests={undefined}
        onComposerOverlayHeightChange={none}
        onPromptEdit={none}
        indirectUploadRoute={null}
        scriptKeybindings={[]}
        threadOwesWork={() => false}
        permissionsShownInStrip={false}
        promptRef={promptRef}
        composerImagesRef={imagesRef}
        composerFilesRef={useRef([])}
        composerTerminalContextsRef={useRef([])}
        onPageScrollKeyDown={() => false}
        onPageScrollKeyUp={none}
        onPageScrollRelease={none}
        onCompactContext={none}
        onSend={() => props.onSend(composerRef.current!.getSendContext())}
        onSteerNextQueuedMessage={() => false}
        onResume={props.onResume}
        onInterrupt={none}
        onSelectActivePendingUserInputOption={() => false}
        onAdvanceActivePendingUserInput={none}
        onDismissActivePendingUserInput={none}
        onPreviousActivePendingUserInputQuestion={none}
        onChangeActivePendingUserInputCustomAnswer={none}
        onProviderModelSelect={none}
        onOpenProviderSetup={none}
        getModelDisabledReason={() => null}
        handleRuntimeModeChange={none}
        focusComposer={none}
        scheduleComposerFocus={none}
        setThreadError={none}
        onExpandImage={none}
        onFileOpen={none}
        editingQueuedAttachments={null}
        onRemoveEditingQueuedAttachment={none}
      />
      <ExpandedImageDialogHost
        threadKey={props.threadKey}
        pinHost={{
          draftTarget: threadRef,
          environmentId,
          projectId: undefined,
          composerRef,
          canSend: props.pendingUserInputs.length === 0,
        }}
      />
    </RegistryContext>
  );
}

async function openPinPopup(pendingUserInputs: ChatComposerProps["pendingUserInputs"] = []) {
  await using stack = new AsyncDisposableStack();
  stack.defer(() => useComposerDraftStore.getState().clearComposerContent(threadRef));
  stack.use(vi.spyOn(environmentSession, "sessionStateAtom").mockReturnValue(session as never));
  const onSend = vi.fn();
  const onResume = vi.fn();
  // The view one test leaves open would otherwise cover the next test's composer.
  const threadKey = `pin-send:${randomUUID()}`;
  stack.use(
    await render(
      <InterruptedChat
        threadKey={threadKey}
        onSend={onSend}
        onResume={onResume}
        pendingUserInputs={pendingUserInputs}
      />,
    ),
  );
  if (pendingUserInputs.length === 0) {
    await expect.element(page.getByRole("button", { name: "Resume thread" })).toBeVisible();
  }
  await act(() =>
    openExpandedImagePreview(threadKey, { images: [agentImage("front.png")], index: 0 }),
  );
  await userEvent.click(imageRegion("front.png"), { position: { x: 100, y: 120 } });
  await expect.element(commentBox()).toHaveFocus();
  const owned = stack.move();
  return { onSend, onResume, [Symbol.asyncDispose]: () => owned.disposeAsync() };
}

it("sends the note from an empty composer instead of resuming the interrupted thread", async () => {
  await using view = await openPinPopup();
  await userEvent.keyboard("Too thick");
  await userEvent.click(page.getByRole("button", { name: /^Send/ }));

  expect(view.onSend).toHaveBeenCalledOnce();
  expect(view.onSend.mock.calls[0]![0]).toMatchObject({
    prompt: expect.stringContaining("front.png pin 1"),
    reviewComments: [{ kind: "image-pin", number: 1, text: "Too thick" }],
  });
  expect(view.onResume).not.toHaveBeenCalled();
  await expect.element(imageRegion("front.png")).toBeVisible();
});

it("holds a pop-up's Send until its marked-up copy has joined", async () => {
  await using view = await openPinPopup();
  using toast = vi.spyOn(toastManager, "add");
  // What `onSend` does before it reads the draft it sends.
  view.onSend.mockImplementation(async () => {
    void stageImagePinCopies({ draftTarget: threadRef, environmentId, direct: false });
    const result = await holdComposerSend(threadRef);
    return result?.status === "ready" ? draft() : null;
  });
  await userEvent.keyboard("Too thick{Control>}{Enter}{/Control}");

  await expect.poll(() => view.onSend).toHaveBeenCalledOnce();
  expect(await view.onSend.mock.results[0]!.value).toMatchObject({
    prompt: expect.stringContaining("front.png pin 1"),
    reviewComments: [{ kind: "image-pin", text: "Too thick" }],
    images: [{ name: "front (pins).jpg", mimeType: "image/jpeg" }],
  });
  expect(toast).not.toHaveBeenCalled();
  expect(view.onResume).not.toHaveBeenCalled();
});

it("offers no Send while the agent has a question open, and Save leaves the answer alone", async () => {
  await using view = await openPinPopup([question]);
  await expect.element(page.getByRole("button", { name: /^Save/ })).toBeVisible();
  expect(page.getByRole("button", { name: /^Send/ }).query()).toBeNull();
  await userEvent.keyboard("Too thick{Enter}");
  await expect.element(commentBox()).not.toBeInTheDocument();

  expect(draft()?.prompt).toContain("front.png pin 1");
  expect(draft()?.reviewComments).toMatchObject([{ kind: "image-pin", text: "Too thick" }]);
  const answer = page
    .elementLocator(document.body)
    .element()
    .querySelector('[contenteditable="true"]');
  expect(answer).not.toBeNull();
  expect(answer!.textContent).not.toContain("pin 1");
  expect(view.onSend).not.toHaveBeenCalled();
});

it("keeps a pin whose chip was clicked when you type next", async () => {
  await using _view = await openPinPopup();
  await userEvent.keyboard("Too thick{Enter}");
  await expect.element(commentBox()).not.toBeInTheDocument();
  await userEvent.keyboard("{Escape}");
  await expect.element(imageRegion("front.png")).not.toBeInTheDocument();

  await userEvent.click(page.getByRole("button", { name: "Image pin, front.png pin 1" }));
  await userEvent.keyboard("thanks");

  await expect.poll(() => draft()?.prompt).toContain("thanks");
  expect(draft()?.reviewComments).toMatchObject([{ kind: "image-pin", text: "Too thick" }]);
});
