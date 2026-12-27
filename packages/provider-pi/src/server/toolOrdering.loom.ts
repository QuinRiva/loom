/**
 * The notice Loom's `tool-ordering` pi extension part sends as a tool update while a call waits for
 * an earlier call of its message (`details.loomWaiting`: true at the start of the wait, false at its
 * end). It says something about the row and is never the call's output.
 *
 * @module provider-pi/server/toolOrdering.loom
 */
import { piRecordField } from "./rpc.ts";

/** Whether the call now waits, or undefined for an ordinary partial result. */
export const loomWaitingNotice = (partialResult: unknown): boolean | undefined => {
  const waiting = piRecordField(piRecordField(partialResult, "details"), "loomWaiting");
  return typeof waiting === "boolean" ? waiting : undefined;
};
