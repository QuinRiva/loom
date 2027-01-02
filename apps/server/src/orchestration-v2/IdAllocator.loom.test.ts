import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import { assert, it } from "@effect/vitest";
import { CommandId, ProviderSessionId, ThreadId } from "@t3tools/contracts/baseSchemas";
import { ProviderDriverKind } from "@t3tools/contracts/providerInstance";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import {
  deriveProviderThread,
  IdAllocatorV2,
  isDelegatedTaskThread,
  layer,
} from "@t3tools/provider-core/server/IdAllocator";

const pi = ProviderDriverKind.make("pi");
const digest = (kind: string) => new RegExp(`^${kind}:[0-9a-f]{32}$`);
const threadId = ThreadId.make(
  "thread:mcp:0cc28c75-66b5-47b5-ae51-12c9f0fd72da:workstream-scaffold:5c2e3575-7687-4878-9e57-3330dabcebba:0",
);

it.effect("derived ids are a bounded, deterministic digest separated by kind", () =>
  Effect.gen(function* () {
    const { allocate, derive } = yield* IdAllocatorV2;
    const nativeItemId = `pi-item:${"x".repeat(600)}`;
    const message = derive.messageFromProviderItem({ driver: pi, nativeItemId });
    assert.match(message, digest("message"));
    assert.strictEqual(message.length, 40);
    assert.strictEqual(message, derive.messageFromProviderItem({ driver: pi, nativeItemId }));
    const others = [
      derive.messageFromProviderItem({ driver: ProviderDriverKind.make("codex"), nativeItemId }),
      derive.nodeFromProviderItem({ driver: pi, nativeItemId }),
      derive.turnItemFromProviderItem({ driver: pi, nativeItemId }),
    ];
    assert.strictEqual(new Set([message, ...others].map((id) => id.split(":")[1])).size, 4);

    const run = derive.run({ threadId, ordinal: 1 });
    const chain = [
      run,
      derive.runAttempt({ runId: run, attemptOrdinal: 1 }),
      derive.rootNodeAttempt({ runId: run, attemptOrdinal: 1 }),
      derive.runSignalTurnItem({ runId: run, signal: "interrupt-request" }),
    ];
    for (const id of chain) assert.isAtMost(id.length, 53);
    // A delegated child keeps upstream's prefix, which isDelegatedTaskThread reads, over its digest.
    const delegated = derive.delegatedTaskThread({
      commandId: CommandId.make(`command:${threadId}`),
    });
    assert.match(delegated, /^thread:delegated-task:[0-9a-f]{32}$/);
    assert.isTrue(isDelegatedTaskThread(delegated));

    assert.match(
      yield* allocate.event({
        threadId,
        commandId: CommandId.make("command:x"),
        providerSessionId: ProviderSessionId.make("provider-session:x"),
      }),
      /^event:[0-9a-f-]{36}$/,
    );
    assert.strictEqual(
      yield* allocate.checkpointScope({ threadId: ThreadId.make("thread:a b"), name: "main" }),
      "checkpoint-scope:thread:thread%3Aa%20b:name:main",
    );

    const providerThreadInput = { driver: pi, nativeThreadId: `pending:${run}` };
    assert.match(deriveProviderThread(providerThreadInput), digest("provider-thread"));
    assert.strictEqual(
      deriveProviderThread(providerThreadInput),
      derive.providerThread(providerThreadInput),
    );
  }).pipe(Effect.provide(layer.pipe(Layer.provide(NodeCrypto.layerSecureRandom)))),
);
