/**
 * Workstream reports under `<stateDir>/workstream-reports/` (durable, never the worktree), path
 * event-sourced as `reportPath` so the parent reads it directly. The quiescence rail's synthesised
 * reports land beside them.
 */
import type { ThreadId } from "@t3tools/contracts/baseSchemas";
import type { OrchestrationV2ProviderFailure } from "@t3tools/contracts/orchestrationV2";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Option from "effect/Option";
import * as Path from "effect/Path";

import { ServerConfig } from "../../config.ts";
import { upsertThreadSearchReport } from "../../persistence/threadSearchIndex.loom.ts";
import { loomPaths } from "../loomPaths.ts";
import { QUIESCENT_REPORT_HEADER } from "../prompt/prose.ts";
import { QUIESCENT_HUMAN_STARTED_LINE } from "../prompt/provenance.ts";

/**
 * Head characters relayed for a report with no response block: one the control
 * plane synthesised (no author to write one) or one written before blocks were
 * required.
 */
export const LEGACY_REPORT_HEAD_LIMIT = 400;

/**
 * A guard against a report that wrapped itself in the tag, not a target length:
 * the block's author decides what the receiver needs.
 */
const RESPONSE_BLOCK_GUARD_LIMIT = 4_000;

const RESPONSE_BLOCK = /<!--\s*response\s*-->([\s\S]*?)<!--\s*\/response\s*-->/;

/**
 * What a notice relays from a report: its first response block, verbatim,
 * when that block has text, else its head cut at `LEGACY_REPORT_HEAD_LIMIT`; `truncated` when
 * either was cut (the block only past the guard).
 */
export const reportResponse = (
  markdown: string,
): { readonly text: string; readonly source: "block" | "head"; readonly truncated: boolean } => {
  const block = RESPONSE_BLOCK.exec(markdown)?.[1]?.trim() ?? "";
  const [text, source, limit] =
    block.length > 0
      ? [block, "block" as const, RESPONSE_BLOCK_GUARD_LIMIT]
      : [markdown.trim(), "head" as const, LEGACY_REPORT_HEAD_LIMIT];
  return text.length > limit
    ? { text: `${text.slice(0, limit)}…`, source, truncated: true }
    : { text, source, truncated: false };
};

const fileStem = (id: string) => id.replace(/[^A-Za-z0-9._-]/g, "_");

/** Writes the file and makes it the thread's `report` row in the search index (latest wins). */
const writeReportFile = Effect.fn("loom.writeReportFile")(function* (
  threadId: ThreadId,
  fileName: string,
  markdown: string,
) {
  const dir = loomPaths(yield* ServerConfig).workstreamReportsDir;
  const fs = yield* FileSystem.FileSystem;
  const filePath = (yield* Path.Path).join(dir, fileName);
  yield* fs.makeDirectory(dir, { recursive: true });
  yield* fs.writeFileString(filePath, markdown);
  yield* upsertThreadSearchReport(threadId, markdown);
  return filePath;
});

/**
 * Writes a submitted report and returns its absolute path:
 * `<threadId>.md`, or `<threadId>.round-<n>.md` inside a gate loop so each
 * routed round keeps its own file. Overwrites a previous file of the same name.
 */
export const writeWorkstreamReport = (threadId: ThreadId, markdown: string, round?: number) =>
  writeReportFile(
    threadId,
    `${fileStem(threadId)}${round === undefined ? "" : `.round-${round}`}.md`,
    markdown,
  );

/** Heads each section a finished thread adds to its report (`appendWorkstreamReport`). */
export const REPORT_ADDITION_HEADING = "## Added after finishing · ";

/** The report above its last added section, or "" when it has none: what a withdrawn last section leaves. */
export const reportAboveLastAddition = (report: string): string =>
  report.slice(0, Math.max(0, report.lastIndexOf(`\n\n${REPORT_ADDITION_HEADING}`)));

const comparedLines = (markdown: string) =>
  markdown
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "" && !/^<!--\s*\/?response\s*-->$/.test(line));

/**
 * Whether a finished thread's submission resends its report: more than half of the report's lines,
 * as first handed back (before any added section), appear verbatim in the submission.
 */
export const repeatsReport = (report: string, submission: string): boolean => {
  const cut = report.indexOf(REPORT_ADDITION_HEADING);
  const original = comparedLines(cut === -1 ? report : report.slice(0, cut));
  const submitted = new Set(comparedLines(submission));
  return original.filter((line) => submitted.has(line)).length > original.length / 2;
};

/** Appends a section to a report file and re-indexes the whole file for thread search. */
export const appendWorkstreamReport = Effect.fn("loom.appendWorkstreamReport")(function* (
  threadId: ThreadId,
  filePath: string,
  section: string,
) {
  const fs = yield* FileSystem.FileSystem;
  const markdown = `${yield* fs.readFileString(filePath)}${section}`;
  yield* fs.writeFileString(filePath, markdown);
  yield* upsertThreadSearchReport(threadId, markdown);
});

/**
 * `<threadId>.quiescent-<run>.md`, where `<run>` is the run id minus the thread id
 * it embeds: a V2 run id is `run:thread:<URI-encoded threadId>:ordinal:<n>`, and a
 * spawned child's id is long enough that repeating it overflows the 255-byte
 * filename limit (DL-470) — so a child's file is `<threadId>.quiescent-ordinal_<n>.md`.
 */
export const synthesisedReportFileName = (threadId: ThreadId, runId: string) =>
  `${fileStem(threadId)}.quiescent-${fileStem(runId.split(`${encodeURIComponent(threadId)}:`).at(-1)!)}.md`;

/**
 * Writes the synthesised report for a thread that ended `runId` without submitting: header (`grace`
 * rendered by the caller), a human-started line when applicable, the provider failure the run ended
 * on as its response block (so the parent's notice quotes it), then its last assistant message.
 * Returns the absolute path.
 */
export const writeSynthesisedReport = (
  threadId: ThreadId,
  runId: string,
  lastAssistantText: string,
  grace: string,
  humanStarted: boolean,
  failure: OrchestrationV2ProviderFailure | null,
) =>
  writeReportFile(
    threadId,
    synthesisedReportFileName(threadId, runId),
    `${QUIESCENT_REPORT_HEADER.replace("<grace>", grace)}${humanStarted ? `\n${QUIESCENT_HUMAN_STARTED_LINE}` : ""}\n\n${
      failure === null
        ? ""
        : `<!-- response -->\nThe last run ended on a provider error (\`${failure.class}\`), not a hand-back:\n\n${failure.message
            .split("\n")
            .map((line) => `> ${line}`)
            .join("\n")}\n<!-- /response -->\n\n`
    }${lastAssistantText}`,
  );

/** Reads a report by its event-sourced absolute path; none when the file is missing or unreadable. */
export const readWorkstreamReportAt = Effect.fn("loom.readWorkstreamReportAt")(function* (
  filePath: string,
) {
  const fs = yield* FileSystem.FileSystem;
  return yield* fs.readFileString(filePath).pipe(
    Effect.asSome,
    Effect.orElseSucceed(() => Option.none<string>()),
  );
});
