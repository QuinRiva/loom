import { describe, expect, it } from "vite-plus/test";
import { AsyncResult } from "effect/reactivity";
import type { AtomCommandResult } from "@t3tools/client-runtime/state/runtime";

import { decideHandoffSend, runComposerDraftIntercept } from "./composerIntercepts";

describe("runComposerDraftIntercept", () => {
  // Minimal stand-in for the composer state `onSend` mutates: a prompt plus the
  // in-flight guard, driven through the same helper ChatView wires up.
  const createHarness = (options: {
    prompt: string;
    dispatch: () => Promise<AtomCommandResult<{ ok: true }, string>>;
  }) => {
    const state = {
      prompt: options.prompt,
      sendInFlight: false,
      dispatches: 0,
      successes: 0,
      failures: 0,
    };
    // Mirrors `onSend`: parse the composer's CURRENT content, bail unless it is
    // still a recognised draft command, then run the shared intercept.
    const submit = async () => {
      if (state.sendInFlight) return "guarded" as const;
      const decision = decideHandoffSend({
        trimmedPrompt: state.prompt.trim(),
        hasAttachmentsOrContexts: false,
      });
      if (decision.kind !== "dispatch") return decision.kind;
      return runComposerDraftIntercept({
        submittedPrompt: state.prompt,
        setSendInFlight: (inFlight) => {
          state.sendInFlight = inFlight;
        },
        clearComposer: () => {
          state.prompt = "";
        },
        readComposerContent: () => ({
          prompt: state.prompt,
          attachmentCount: 0,
          terminalContextCount: 0,
          previewAnnotationCount: 0,
          reviewCommentCount: 0,
          threadContextCount: 0,
        }),
        restoreComposer: (prompt) => {
          state.prompt = prompt;
        },
        dispatch: () => {
          state.dispatches += 1;
          return options.dispatch();
        },
        onSuccess: () => {
          state.successes += 1;
        },
        onFailure: () => {
          state.failures += 1;
        },
      });
    };
    return { state, submit };
  };

  // Resolves on a later microtask, so every synchronous press lands while it is in flight.
  const succeedAfterLatency = async (): Promise<AtomCommandResult<{ ok: true }, string>> => {
    await Promise.resolve();
    return AsyncResult.success({ ok: true } as const);
  };

  it("dispatches once for a burst of repeated submissions (the double-fire bug)", async () => {
    const { state, submit } = createHarness({
      prompt: "/handoff extract the retry logic",
      dispatch: succeedAfterLatency,
    });

    // Eight synchronous presses while the first RPC is still in flight — the
    // shape that previously produced eight drafters and seven duplicate goals.
    const outcomes = await Promise.all(Array.from({ length: 8 }, () => submit()));

    expect(state.dispatches).toBe(1);
    expect(state.successes).toBe(1);
    expect(outcomes.filter((outcome) => outcome === "success")).toHaveLength(1);
    expect(state.prompt).toBe("");
    expect(state.sendInFlight).toBe(false);
  });
});
