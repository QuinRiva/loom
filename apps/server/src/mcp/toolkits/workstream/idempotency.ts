/**
 * Deterministic ids for creating handlers in upstream's `stableCommandId` shape: namespace, operation
 * and request key. With a `clientRequestId` a retry reproduces the ids and the command receipt makes
 * it a no-op; without one the key is a fresh uuid.
 */
// oxlint-disable effecttsgo/node-builtin-import -- a pure digest, no service needed.
import * as NodeCrypto from "node:crypto";

import { CommandId, ThreadId } from "@t3tools/contracts/baseSchemas";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Effect from "effect/Effect";

/** Whose ids these are: a thread's session here, or a sending thread on a linked machine. */
interface Namespaced {
  readonly scope: { readonly requestNamespace: string };
}

export const requestKey = (clientRequestId: string | undefined) =>
  clientRequestId === undefined
    ? Effect.flatMap(SecureRandom.SecureRandom, (random) => random.uuidV4())
    : Effect.succeed(clientRequestId);

const stableId = (
  kind: string,
  caller: Namespaced,
  key: string,
  operation: string,
  index: number | undefined,
) =>
  [
    kind,
    "mcp",
    ...[caller.scope.requestNamespace, operation, key].map(encodeURIComponent),
    ...(index === undefined ? [] : [String(index)]),
  ].join(":");

export const stableCommandId = (
  caller: Namespaced,
  key: string,
  operation: string,
  index?: number,
) => CommandId.make(stableId("command", caller, key, operation, index));

/** A child's thread id; the operation segment keeps it apart from upstream's delegate_task ids. */
export const stableThreadId = (
  caller: Namespaced,
  key: string,
  operation: string,
  index?: number,
) => ThreadId.make(stableId("thread", caller, key, operation, index));

/**
 * A uuid for a row that is not a command (a goal, a goal task): fresh without a
 * `clientRequestId`, else derived from it so a retry rewrites the same row.
 * Uuid-shaped because the task-tree parser reads an unknown uuid as a stale id.
 */
export const createdUuid = (
  caller: Namespaced,
  clientRequestId: string | undefined,
  operation: string,
) =>
  clientRequestId === undefined
    ? requestKey(undefined)
    : Effect.succeed(
        NodeCrypto.createHash("sha256")
          .update(stableId("row", caller, clientRequestId, operation, undefined))
          .digest("hex")
          .slice(0, 32)
          .replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5"),
      );
