/**
 * On-disk kickoff briefs under `<stateDir>/workstream-briefs/`, path event-sourced as
 * `kickoffBriefPath`. A brief may be overwritten while a kickoff reads it, so writes are atomic
 * (temp sibling renamed into place).
 */
import type { ThreadId } from "@t3tools/contracts/baseSchemas";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Option from "effect/Option";
import * as Path from "effect/Path";

import { ServerConfig } from "../../config.ts";
import { loomPaths } from "../loomPaths.ts";

/** Writes a thread's brief atomically and returns its absolute path. */
export const writeWorkstreamBrief = Effect.fn("loom.writeWorkstreamBrief")(function* (
  threadId: ThreadId,
  markdown: string,
) {
  const dir = loomPaths(yield* ServerConfig).workstreamBriefsDir;
  const fs = yield* FileSystem.FileSystem;
  const filePath = (yield* Path.Path).join(dir, `${threadId.replace(/[^A-Za-z0-9._-]/g, "_")}.md`);
  const tempPath = `${filePath}.tmp-${yield* (yield* SecureRandom.SecureRandom).uuidV4()}`;
  yield* fs.makeDirectory(dir, { recursive: true });
  yield* fs.writeFileString(tempPath, markdown);
  yield* fs.rename(tempPath, filePath).pipe(
    // A failed rename must not leave the temp file behind.
    Effect.tapError(() => fs.remove(tempPath).pipe(Effect.ignore)),
  );
  return filePath;
});

/** Reads a brief by its absolute path; none when the file is missing or unreadable. */
export const readWorkstreamBriefAt = Effect.fn("loom.readWorkstreamBriefAt")(function* (
  filePath: string,
) {
  const fs = yield* FileSystem.FileSystem;
  return yield* fs.readFileString(filePath).pipe(
    Effect.asSome,
    Effect.orElseSucceed(() => Option.none<string>()),
  );
});
