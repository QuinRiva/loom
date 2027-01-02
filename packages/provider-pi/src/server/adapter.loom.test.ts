// loom: Loom's pi adapter behaviours, on upstream's AdapterHarness (re-homed from adapter.test.ts,
// pull 19 DL-3512): background jobs, a tool call that dies with Pi, and pi's refused Compact.
import { assert, describe, it } from "@effect/vitest";
import { ProviderSessionId, ThreadId } from "@t3tools/contracts/baseSchemas";
import type * as ProviderAdapter from "@t3tools/provider-core/server/ProviderAdapter";
import type * as ProviderContinuationRequests from "@t3tools/provider-core/server/ProviderContinuationRequests";
import * as AdapterHarness from "@t3tools/provider-testing/adapterHarness";
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import type * as Scope from "effect/Scope";

import { PI_INSTANCE_ID, makeFakePi, makeFakePiAdapter, pi } from "./fakePi.testkit.ts";
import { isProgressUpdate, LOOM_THINKING_SIGNATURE_STATUS_KEY } from "./progressUpdates.loom.ts";

const layerTest = AdapterHarness.testLayer();

const piTest = <A, E>(
  name: string,
  body: Effect.Effect<A, E, AdapterHarness.TestServices | Scope.Scope>,
) => it.effect(name, () => body.pipe(Effect.scoped, Effect.provide(layerTest)));

const piEach = <T, A, E>(
  cases: ReadonlyArray<T>,
  name: string,
  body: (row: T) => Effect.Effect<A, E, AdapterHarness.TestServices | Scope.Scope>,
) => it.effect.each(cases)(name, (row) => body(row).pipe(Effect.scoped, Effect.provide(layerTest)));

// Upstream's openPi (adapter.test.ts), cut to the options these cases use.
const openPi = Effect.fn("PiLoomTest.open")(function* (options: { withOffers?: boolean } = {}) {
  const fake = yield* makeFakePi();
  const offers = yield* Queue.unbounded<ProviderContinuationRequests.ProviderContinuationRequest>();
  const adapter = yield* makeFakePiAdapter(
    fake,
    options.withOffers
      ? { continuationRequests: { offer: (req) => Queue.offer(offers, req).pipe(Effect.asVoid) } }
      : {},
  );
  const harness = yield* AdapterHarness.open(adapter, {
    threadId: ThreadId.make("thread-pi-loom-test"),
    providerSessionId: ProviderSessionId.make("provider-session-pi-loom-test"),
    modelSelection: { instanceId: PI_INSTANCE_ID, model: "default" },
    runtimePolicy: { runtimeMode: "full-access", interactionMode: "default", cwd: null },
    backgroundCompaction: Effect.succeed(false),
  });
  return { fake, harness, offers, thread: yield* harness.ensureThread() };
});

// The start of a real signature: protobuf whose field 8 names the kind of block.
const signatureLabelled = (label: string) =>
  Buffer.concat([
    Buffer.from("080412f0150a1108241802380142", "hex"),
    Buffer.from([label.length]),
    Buffer.from(label),
    Buffer.from("120cad0cbb99ea532e899e8f54111a0cb9bff64b", "hex"),
  ]).toString("base64");

const after = (harness: AdapterHarness.AdapterHarness) => {
  const seen = new Set(harness.events());
  return (event: ProviderAdapter.ProviderAdapterEvent) => !seen.has(event);
};

/** A thinking block as pi streams it: the extension's signature line comes just before its end. */
const signedThinking = (contentIndex: number, text: string, signature: string) => [
  pi.thinkingDelta(contentIndex, text),
  pi.status(LOOM_THINKING_SIGNATURE_STATUS_KEY, signature),
  pi.thinkingEnd(contentIndex, text),
];

/** Each message and thought in timeline order, as last reported. */
const finalProse = (harness: AdapterHarness.AdapterHarness) => {
  const items = new Map(
    harness
      .events()
      .flatMap((event) =>
        event.type === "turn_item.updated" &&
        (event.turnItem.type === "assistant_message" || event.turnItem.type === "reasoning")
          ? [[event.turnItem.id, event.turnItem] as const]
          : [],
      ),
  );
  return [...items.values()]
    .toSorted((a, b) => a.ordinal - b.ordinal)
    .map(({ type, text, status }) => [type, text, status]);
};

describe("isProgressUpdate", () => {
  it.each([
    ["an update's label", signatureLabelled("narration"), true],
    ["reasoning's label", signatureLabelled("thinking"), false],
    ["a label Loom does not know", signatureLabelled("narrative"), false],
    ["no signature", undefined, false],
    ["an empty signature", "", false],
    ["another provider's signature", '{"id":"rs_1","type":"reasoning"}', false],
    ["the word outside the label's field", Buffer.from("narration").toString("base64"), false],
  ])("reads %s", (_name, signature, expected) => {
    assert.equal(isProgressUpdate(signature), expected);
  });
});

describe("PiAdapterV2 (loom)", () => {
  // Claude's notes between tool calls arrive as thinking blocks (progressUpdates.loom.ts).
  piTest(
    "shows a progress update as an interim message and keeps every other thinking block a thought",
    Effect.gen(function* () {
      const { fake, harness, thread } = yield* openPi();
      const turn = yield* thread.startTurn("Hello pi");
      yield* fake.takeRequest("prompt");
      yield* fake.emitAll(
        pi.agentStart,
        pi.assistantStart,
        ...signedThinking(0, "Weighing it up.", signatureLabelled("thinking")),
        ...signedThinking(1, "The run is half done.", signatureLabelled("narration")),
        // No signature line of its own: the update's must not carry over.
        pi.thinkingDelta(2, "Unsigned."),
        pi.thinkingEnd(2, "Unsigned."),
        ...signedThinking(3, "Undecodable.", "%%%"),
        pi.assistantEnd(),
        pi.assistantStart,
        pi.textDelta("All done."),
        pi.textEnd("All done."),
        pi.assistantEnd("All done."),
        pi.agentEnd(),
        pi.settled(),
      );
      yield* turn.awaitTerminal();
      assert.deepEqual(finalProse(harness), [
        ["reasoning", "Weighing it up.", "completed"],
        ["assistant_message", "The run is half done.", "completed"],
        ["reasoning", "Unsigned.", "completed"],
        ["reasoning", "Undecodable.", "completed"],
        ["assistant_message", "All done.", "completed"],
      ]);
      assert.deepEqual(
        harness
          .events()
          .flatMap((event) =>
            event.type === "message.updated" && !event.message.streaming
              ? [event.message.text]
              : [],
          ),
        ["The run is half done.", "All done."],
      );
      // The signature line is Loom's own channel, never a status entry.
      assert.isFalse(
        harness
          .events()
          .some(
            (event) =>
              event.type === "provider_session.updated" &&
              (event.providerSession.extensionStatuses ?? []).length > 0,
          ),
      );
    }),
  );

  piTest(
    "keeps a buffered wake's signatures with their own blocks",
    Effect.gen(function* () {
      const { fake, harness, offers, thread } = yield* openPi({ withOffers: true });
      yield* fake.emitAll(
        pi.agentStart,
        pi.assistantStart,
        ...signedThinking(0, "Weighing it up.", signatureLabelled("thinking")),
        ...signedThinking(1, "The job is done.", signatureLabelled("narration")),
        pi.assistantEnd(),
        pi.agentEnd(),
        pi.settled(),
      );
      const offer = yield* Queue.take(offers);
      yield* offer.dispatchIfCurrent!(Effect.void);
      const turn = yield* thread.startTurn("wake", {
        createdBy: "agent",
        creationSource: "provider",
      });
      yield* turn.awaitTerminal();
      assert.deepEqual(finalProse(harness), [
        ["reasoning", "Weighing it up.", "completed"],
        ["assistant_message", "The job is done.", "completed"],
      ]);
    }),
  );

  // Loom's background jobs report over the `loom-jobs` status line (backgroundJobs.loom.ts).
  piTest(
    "pins the session while a background job runs and names the job on its wake",
    Effect.gen(function* () {
      const { fake, harness, offers } = yield* openPi({ withOffers: true });
      let dialogs = 0;
      // pi's events are handled in order: a dialog's runtime request marks the status as read.
      const setStatus = (status: unknown) =>
        Effect.gen(function* () {
          yield* fake.emit(pi.status("loom-jobs", JSON.stringify(status), `status-${dialogs}`));
          const id = `sync-${++dialogs}`;
          yield* fake.emit(pi.confirm(id, id));
          yield* harness.awaitRequest((request) => request.nativeRequestRef?.nativeId === id);
        });
      assert.isFalse(yield* harness.session.hasPendingBackgroundWork!);
      yield* setStatus({ running: 1 });
      assert.isTrue(yield* harness.session.hasPendingBackgroundWork!);
      yield* setStatus({ running: 0 });
      assert.isFalse(yield* harness.session.hasPendingBackgroundWork!);
      yield* setStatus("not json");
      assert.isFalse(yield* harness.session.hasPendingBackgroundWork!);

      const summary = "Background job finished (exit 0): python eval.py --gold";
      yield* setStatus({ running: 0, wake: { summary, outcome: "completed" } });
      yield* fake.emit(pi.agentStart);
      const offer = yield* Queue.take(offers);
      assert.deepEqual(offer.notification, {
        source: { kind: "command" },
        outcome: "completed",
        summary,
      });
    }),
  );

  // A Loom background job dies with Pi, so that exit is a failure, not an idle stop.
  piTest(
    "ends the session in error when Pi exits while a Loom background job runs",
    Effect.gen(function* () {
      const { fake, harness } = yield* openPi();
      yield* fake.emit(pi.status("loom-jobs", JSON.stringify({ running: 1 }), "status"));
      // pi's events are handled in order: a later keyed status marks the job status as read.
      yield* fake.emit(pi.status("barrier", "read"));
      yield* harness.awaitEventOf("provider_session.updated", (event) =>
        (event.providerSession.extensionStatuses ?? []).some((entry) => entry.key === "barrier"),
      );
      const fresh = after(harness);
      yield* fake.closeStdout;
      const ended = yield* harness.awaitEventOf(
        "provider_session.updated",
        (event) =>
          fresh(event) &&
          (event.providerSession.status === "error" || event.providerSession.status === "stopped"),
      );
      assert.equal(ended.providerSession.status, "error");
    }),
  );

  // adapter.ts finalizeTurn: a call still open when Pi exits is ended, keeping a shell's last partial.
  piTest(
    "ends a tool call still running when Pi exits mid-turn",
    Effect.gen(function* () {
      const { fake, harness, thread } = yield* openPi();
      const turn = yield* thread.startTurn("Hello pi");
      yield* fake.takeRequest("prompt");
      yield* fake.emit(pi.agentStart);
      yield* fake.emit(
        pi.toolStart("shell-call", "bash", { command: "kill -TERM -- -$(ps -o pgid= -p 42)" }),
      );
      yield* fake.emit(
        pi.toolUpdate("shell-call", "bash", { content: [{ type: "text", text: "partial" }] }),
      );
      // Upstream streams a shell's partial output as deltas, not as item updates.
      yield* harness.awaitEventOf("command_output.delta", (event) => event.chunk === "partial");
      yield* fake.closeStdout;
      const ended = yield* harness.awaitEventOf(
        "turn_item.updated",
        (event) =>
          event.turnItem.type === "command_execution" && event.turnItem.status !== "running",
      );
      // The streamed deltas are live only, so the ending update carries the last partial.
      assert.isTrue(
        ended.turnItem.type === "command_execution" &&
          ended.turnItem.status === "failed" &&
          ended.turnItem.completedAt !== null &&
          ended.turnItem.output === "partial",
      );
      const terminal = yield* turn.awaitTerminal();
      assert.deepEqual(
        { status: terminal.status, failure: terminal.failure?.message },
        { status: "failed", failure: "Pi process exited unexpectedly." },
      );
    }),
  );

  // toolOrdering.loom.ts: the notice marks the row and is never the call's output.
  piEach(
    [
      { toolName: "read", args: { path: "a.png" }, type: "dynamic_tool" },
      { toolName: "bash", args: { command: "./made.sh" }, type: "command_execution" },
    ] as const,
    "marks a held $toolName until its wait ends",
    ({ toolName, args, type }) =>
      Effect.gen(function* () {
        const { fake, harness, thread } = yield* openPi();
        const turn = yield* thread.startTurn("Hello pi");
        yield* fake.takeRequest("prompt");
        yield* fake.emit(pi.agentStart);
        const notice = (loomWaiting: boolean) =>
          pi.toolUpdate(
            "held",
            toolName,
            { content: [{ type: "text", text: "Waiting" }], details: { loomWaiting } },
            { args },
          );
        const nextItem = Effect.fn("PiLoomTest.nextItem")(function* (
          event: Parameters<typeof fake.emit>[0],
        ) {
          const fresh = after(harness);
          yield* fake.emit(event);
          const { turnItem } = yield* harness.awaitEventOf(
            "turn_item.updated",
            (update) => fresh(update) && update.turnItem.type === type,
          );
          assert.isTrue(turnItem.type === "dynamic_tool" || turnItem.type === "command_execution");
          return turnItem as Extract<
            typeof turnItem,
            { type: "dynamic_tool" | "command_execution" }
          >;
        });
        assert.notProperty(yield* nextItem(pi.toolStart("held", toolName, args)), "loom");
        const held = yield* nextItem(notice(true));
        assert.deepEqual(held.loom, { heldForEarlierCall: true });
        assert.equal(held.status, "running");
        assert.notProperty(held, "output");
        const released = yield* nextItem(notice(false));
        assert.notProperty(released, "loom");
        assert.equal(released.status, "running");
        yield* nextItem(notice(true));
        // Pi dies while the call is held: the row ends without the mark or the notice as output.
        yield* fake.closeStdout;
        const ended = yield* harness.awaitEventOf(
          "turn_item.updated",
          (event) => event.turnItem.type === type && event.turnItem.status !== "running",
        );
        assert.equal(ended.turnItem.status, "failed");
        assert.notProperty(ended.turnItem, "loom");
        assert.notProperty(ended.turnItem, "output");
        assert.isFalse(harness.events().some((event) => event.type === "command_output.delta"));
        yield* turn.awaitTerminal();
      }),
  );

  // pi refusing a Compact (nothing to compact, already compacted) ends the turn completed, and its
  // row says why without claiming a failure or a compaction.
  piEach(
    [
      {
        name: "completes a compact Pi refuses as too small",
        compactionEnd: {
          aborted: false,
          errorMessage: "Compaction failed: Nothing to compact (session too small)",
        },
        error: "Nothing to compact (session too small)",
        status: "completed",
        item: { status: "cancelled", summary: "Nothing to compact (session too small)" },
      },
      {
        name: "completes a compact Pi refuses as already compacted",
        compactionEnd: { aborted: false, errorMessage: "Compaction failed: Already compacted" },
        error: "Already compacted",
        status: "completed",
        item: { status: "cancelled", summary: "Already compacted" },
      },
      {
        name: "keeps a compact that really failed as failed",
        compactionEnd: { aborted: false, errorMessage: "Compaction failed: model request failed" },
        error: "model request failed",
        status: "failed",
        item: { status: "failed", summary: "Compaction failed: model request failed" },
      },
    ] as const,
    "$name",
    ({ compactionEnd, error, status, item }) =>
      Effect.gen(function* () {
        const { fake, harness, thread } = yield* openPi();
        const turn = yield* thread.startTurn("/compact");
        yield* fake.takeRequest("compact");
        yield* fake.emitAll(pi.compactStart(), pi.compactEnd({ result: null, ...compactionEnd }));
        yield* fake.emit({ type: "response", command: "compact", success: false, error });
        const terminal = yield* turn.awaitTerminal();
        assert.deepEqual(
          { status: terminal.status, failure: terminal.failure?.message },
          { status, failure: status === "failed" ? error : undefined },
        );
        const row = harness.turnItems().findLast((candidate) => candidate.type === "compaction");
        assert.deepEqual(
          row?.type === "compaction" ? { status: row.status, summary: row.summary } : null,
          item,
        );
      }),
  );
});
