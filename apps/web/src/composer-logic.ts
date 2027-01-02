import "./composer-markdown-math";
import type { ClientSettings } from "@t3tools/contracts/settings";
import type { AssistantCitation } from "@t3tools/contracts/assistantCitations";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type { ResolvedKeybindingsConfig } from "@t3tools/contracts/keybindings";
import { composerRequiresModifier } from "@t3tools/client-runtime/composer-shortcut-context";
import type { ComposerPathSearchTarget } from "@t3tools/client-runtime/state/threads";
import {
  serializeAssistantCitation,
  withAssistantCitationComment,
} from "@t3tools/shared/assistantCitations";
import type { ComposerContextReferenceOccurrence } from "@t3tools/shared/composerContextReferences";
import {
  detectComposerTrigger as detectSharedComposerTrigger,
  type ComposerTrigger as SharedComposerTrigger,
} from "@t3tools/shared/composerTrigger"; // loom: wrapped for the `!` trigger
import {
  continueComposerTrigger as continueSharedComposerTrigger,
  resolveActiveComposerTrigger as resolveSharedActiveComposerTrigger,
} from "@t3tools/client-runtime/composer-editor/trigger-continuation"; // loom: wrapped for the `!` trigger
import {
  splitPromptIntoComposerSegments,
  type ComposerPromptSegment,
} from "@t3tools/client-runtime/composer-editor/mentions";

import {
  resolveShortcutCommand,
  type ShortcutEventLike,
  type ShortcutMatchContext,
} from "./keybindings";

// loom: `thread` is the `!` thread-reference trigger (DL-750); the web composer wraps shared's detector.
export type ComposerTrigger =
  | SharedComposerTrigger
  | (Omit<SharedComposerTrigger, "kind"> & { kind: "thread" });
export type ComposerTriggerKind = ComposerTrigger["kind"];
// loom: `/handoff` and `/retro` are client-side intercepts (loom/composerIntercepts.ts).
export type ComposerSlashCommand =
  | "model"
  | "secret"
  | "side"
  | "btw"
  | "clear"
  | "fork"
  | "captain"
  | "wrapped"
  | "handoff"
  | "retro";
export type ComposerSubmissionIntent = "foreground" | "background" | "next" | "alternate";

/** Past a space, an `@` search that no name fits may be prose, so it shows no menu and owns no keys. */
export function isComposerMenuShown(trigger: ComposerTrigger | null, itemCount: number): boolean {
  // loom: the `!` query spans spaces, so its menu closes once nothing matches (DL-750).
  if (trigger?.kind === "thread") return itemCount > 0;
  return (
    trigger !== null && (itemCount > 0 || trigger.kind !== "path" || !/\s/u.test(trigger.query))
  );
}

export function isPathSuggestionCurrent(
  searchTarget: ComposerPathSearchTarget,
  trigger: ComposerTrigger | null,
  environmentId: EnvironmentId | null,
  cwd: string | null,
) {
  return (
    trigger?.kind === "path" &&
    searchTarget.environmentId === environmentId &&
    searchTarget.cwd === cwd &&
    // Past a space the menu only offers names that contain the query, whichever search found them.
    (searchTarget.query === trigger.query.trim() || /\s/u.test(trigger.query))
  );
}

export function formatAssistantCitationForComposer(citation: AssistantCitation, comment = "") {
  return `${serializeAssistantCitation(withAssistantCitationComment(citation, comment))} `;
}

/**
 * What else a send-and-next chord means in the same thread. A key bound only to send-and-next
 * means nothing else and always leaves.
 */
export function sendAndNextChordMeanings(
  input: Parameters<typeof composerSubmissionIntentForKey>[0],
): { readonly sendsQueuedMessage: boolean; readonly followsUp: boolean } {
  const sendsQueuedMessage =
    resolveShortcutCommand(input.event, input.keybindings, {
      ...(input.platform === undefined ? {} : { platform: input.platform }),
      // The queued row resolves the chord it shows with this same context. Left out, editableFocus
      // would be read from the focused composer.
      context: { terminalFocus: false, editableFocus: false },
    }) === "thread.steerQueuedMessage";
  return {
    sendsQueuedMessage,
    followsUp:
      sendsQueuedMessage ||
      composerSubmissionIntentForKey({ ...input, isRunning: true }) === "alternate",
  };
}

export function composerSubmissionIntentForKey(input: {
  event: ShortcutEventLike & { isComposing?: boolean; keyCode?: number; repeat?: boolean };
  keybindings: ResolvedKeybindingsConfig;
  /** The when-clause context ChatView's shortcut listeners see, so both resolve Enter alike. */
  context: Partial<ShortcutMatchContext> | (() => Partial<ShortcutMatchContext>);
  platform?: string;
  isSoftwareKeyboardOpen: boolean;
  /** Whether the client can show a software keyboard at all, open or not. */
  hasSoftwareKeyboard: boolean;
  isDraftThread: boolean;
  isRunning?: boolean;
  sendShortcut?: ClientSettings["sendShortcut"];
  prompt?: string;
}): ComposerSubmissionIntent | null {
  const { event } = input;
  if (event.isComposing || event.keyCode === 229 || event.repeat) return null;
  // A software keyboard's Enter has no physical key behind it, so its `code` is empty. Android
  // resizes both viewports for the keyboard, which the viewport check reads as a window resize.
  // Dictation and macro tools on a computer inject Enter with an empty `code` too, and theirs sends.
  const isSoftwareKeyboardEnter =
    input.isSoftwareKeyboardOpen || (input.hasSoftwareKeyboard && event.code === "");
  if (isSoftwareKeyboardEnter && event.key === "Enter" && !event.metaKey && !event.ctrlKey)
    return null;
  const command = resolveShortcutCommand(event, input.keybindings, {
    ...(input.platform === undefined ? {} : { platform: input.platform }),
    ...(event.key === "Enter"
      ? {}
      : {
          matchCommand: (candidate) =>
            candidate === "composer.sendAlternate" ||
            candidate === "composer.sendBackground" ||
            candidate === "composer.sendAndNewThread" ||
            candidate === "composer.sendAndNextThread",
        }),
    readContext: () => ({
      ...(typeof input.context === "function" ? input.context() : input.context),
      composerFocus: true,
      editableFocus: true,
      draftThreadRoute: input.isDraftThread,
      turnRunning: input.isRunning === true,
      composerRequiresModifier: composerRequiresModifier(input.sendShortcut, input.prompt ?? ""),
    }),
  });
  if (command === "composer.sendAlternate" && input.isRunning) return "alternate";
  if (command === "composer.sendBackground" && input.isDraftThread) return "background";
  if (command === "composer.sendAndNewThread" && !input.isDraftThread) return "background";
  if (command === "composer.sendAndNextThread" && !input.isDraftThread) return "next";
  // `useChatShortcuts` consumes `thread.steerQueuedMessage` whenever a queued message exists,
  // so reaching here means the queue is empty.
  if (
    (command !== null && command !== "thread.steerQueuedMessage") ||
    event.key !== "Enter" ||
    event.shiftKey ||
    event.altKey
  )
    return null;
  if (
    composerRequiresModifier(input.sendShortcut, input.prompt ?? "") &&
    !event.metaKey &&
    !event.ctrlKey
  )
    return null;
  return "foreground";
}

function clampCursor(text: string, cursor: number): number {
  if (!Number.isFinite(cursor)) return text.length;
  return Math.max(0, Math.min(text.length, Math.floor(cursor)));
}

// loom: the `!` scan-back's own token helpers (shared's are private).
function isWhitespace(char: string): boolean {
  return /\s/.test(char);
}

function tokenStartForCursor(text: string, cursor: number): number {
  let index = cursor - 1;
  while (index >= 0 && !isWhitespace(text[index] ?? "")) {
    index -= 1;
  }
  return index + 1;
}

/**
 * loom: thread titles are multi-word, so unlike `@`/`#`/`$` the query spans spaces back to
 * the nearest token-starting `!` on the line. The menu closes once nothing matches, so a
 * stray `!` in prose never leaves a menu hanging.
 */
function threadTriggerStart(text: string, lineStart: number, cursor: number): number | null {
  for (let index = cursor - 1; index >= lineStart; index -= 1) {
    if (text[index] === "!" && (index === lineStart || isWhitespace(text[index - 1] ?? ""))) {
      return index;
    }
  }
  return null;
}

export function expandCollapsedComposerCursor(
  text: string,
  cursorInput: number,
  literalText = false,
): number {
  if (literalText) return clampCursor(text, cursorInput);
  const collapsedCursor = clampCursor(text, cursorInput);
  const segments = splitPromptIntoComposerSegments(text);
  if (segments.length === 0) {
    return collapsedCursor;
  }

  let remaining = collapsedCursor;
  let expandedCursor = 0;

  for (const segment of segments) {
    if (segment.type !== "text") {
      const expandedLength = segment.source.length;
      if (remaining <= 1) {
        return expandedCursor + (remaining === 0 ? 0 : expandedLength);
      }
      remaining -= 1;
      expandedCursor += expandedLength;
      continue;
    }

    const segmentLength = segment.text.length;
    if (remaining <= segmentLength) {
      return expandedCursor + remaining;
    }
    remaining -= segmentLength;
    expandedCursor += segmentLength;
  }

  return expandedCursor;
}

function collapsedSegmentLength(segment: ComposerPromptSegment): number {
  if (segment.type === "text") {
    return segment.text.length;
  }
  return 1;
}

function clampCollapsedComposerCursorForSegments(
  segments: ReadonlyArray<ComposerPromptSegment>,
  cursorInput: number,
): number {
  const collapsedLength = segments.reduce(
    (total, segment) => total + collapsedSegmentLength(segment),
    0,
  );
  if (!Number.isFinite(cursorInput)) {
    return collapsedLength;
  }
  return Math.max(0, Math.min(collapsedLength, Math.floor(cursorInput)));
}

export function clampCollapsedComposerCursor(
  text: string,
  cursorInput: number,
  literalText = false,
): number {
  if (literalText) return clampCursor(text, cursorInput);
  return clampCollapsedComposerCursorForSegments(
    splitPromptIntoComposerSegments(text),
    cursorInput,
  );
}

export function collapseExpandedComposerCursor(
  text: string,
  cursorInput: number,
  literalText = false,
  contextReferences?: ReadonlyArray<ComposerContextReferenceOccurrence>,
): number {
  if (literalText) return clampCursor(text, cursorInput);
  const expandedCursor = clampCursor(text, cursorInput);
  const segments = splitPromptIntoComposerSegments(text, contextReferences);
  if (segments.length === 0) {
    return expandedCursor;
  }

  let remaining = expandedCursor;
  let collapsedCursor = 0;

  for (const segment of segments) {
    if (segment.type !== "text") {
      const expandedLength = segment.source.length;
      if (remaining === 0) {
        return collapsedCursor;
      }
      if (remaining <= expandedLength) {
        return collapsedCursor + 1;
      }
      remaining -= expandedLength;
      collapsedCursor += 1;
      continue;
    }

    const segmentLength = segment.text.length;
    if (remaining <= segmentLength) {
      return collapsedCursor + remaining;
    }
    remaining -= segmentLength;
    collapsedCursor += segmentLength;
  }

  return collapsedCursor;
}

/** loom: shared's detector, then the `!` thread scan-back (DL-750) when the word under the cursor has no trigger of its own. */
export function detectComposerTrigger(text: string, cursorInput: number): ComposerTrigger | null {
  const trigger = detectSharedComposerTrigger(text, cursorInput);
  if (trigger !== null) return trigger;
  const cursor = clampCursor(text, cursorInput);
  const lineStart = text.lastIndexOf("\n", Math.max(0, cursor - 1)) + 1;
  // No `!` on the line: skip the per-character scans, which keeps long pasted words cheap.
  if (text.lastIndexOf("!", cursor - 1) < lineStart) return null;
  // An `@`, `/` or currency word shared declined (`@a.ts:12`, a path, `$5`) never reaches the scan-back.
  if (/^[@/\p{Sc}]/u.test(text.slice(tokenStartForCursor(text, cursor), cursor))) return null;
  const threadStart = threadTriggerStart(text, lineStart, cursor);
  return threadStart === null
    ? null
    : {
        kind: "thread",
        query: text.slice(threadStart + 1, cursor),
        rangeStart: threadStart,
        rangeEnd: cursor,
      };
}

/** loom: client-runtime's continuation, then the `!` thread trigger it cannot see (DL-750). */
export function continueComposerTrigger(input: {
  readonly previous: {
    readonly text: string | null;
    readonly cursor: number;
    readonly trigger: ComposerTrigger | null;
  } | null;
  readonly text: string;
  readonly cursor: number;
}): ComposerTrigger | null {
  const { previous, text, cursor } = input;
  const active = previous?.trigger ?? null;
  const continued = continueSharedComposerTrigger({
    previous: previous && { ...previous, trigger: active?.kind === "thread" ? null : active },
    text,
    cursor,
  });
  if (continued !== null) return continued;
  const detected = detectComposerTrigger(text, cursor);
  return detected?.kind === "thread" ? detected : null;
}

/** loom: client-runtime's check that the open trigger is still at the caret, `!` included (DL-750). */
export function resolveActiveComposerTrigger(
  active: ComposerTrigger | null,
  text: string,
  cursor: number,
): ComposerTrigger | null {
  if (active?.kind !== "thread") return resolveSharedActiveComposerTrigger(active, text, cursor);
  const detected = detectComposerTrigger(text, cursor);
  return detected?.kind === "thread" && detected.rangeStart === active.rangeStart ? detected : null;
}

export function pastedPathQueryLength(
  lineBefore: string,
  pasted: string,
  pathQueryActive = true,
): number {
  if (!pathQueryActive) return 0;
  if (detectComposerTrigger(lineBefore, lineBefore.length)?.kind !== "path") return 0;
  return /^\S*/.exec(pasted)![0].length;
}

export function composerStateAtPromptEnd(
  text: string,
  literalText = false,
): {
  cursor: number;
  trigger: ComposerTrigger | null;
} {
  const cursor = collapseExpandedComposerCursor(text, text.length, literalText);
  return {
    cursor,
    trigger: literalText ? null : detectComposerTrigger(text, text.length),
  };
}

/**
 * A replacement ending in a space swallows one space already after the range, so inserting
 * `@file ` before existing text does not leave a double space.
 */
export function extendReplacementRangeForTrailingSpace(
  text: string,
  rangeEnd: number,
  replacement: string,
): number {
  if (!replacement.endsWith(" ")) {
    return rangeEnd;
  }
  return text[rangeEnd] === " " ? rangeEnd + 1 : rangeEnd;
}

export { replaceTextRange } from "@t3tools/shared/composerTrigger";
