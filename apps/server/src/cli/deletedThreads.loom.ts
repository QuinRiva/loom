// loom: `t3 doctor deleted-threads`, the read-only listing of what Loom's cleanup would remove for
// deleted threads (plans/thread-delete-reach §5). It runs the cleanup's own selection.
import * as NodeSqliteClient from "@t3tools/shared/nodeSqliteClient";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { Command, Flag, GlobalFlag } from "effect/cli";

import * as ServerConfig from "../config.ts";
import { listDeletedThreads } from "../loom/deletedThreads/DeletedThreadCleanup.ts";
import {
  KEPT_REASONS,
  LEFTOVER_KINDS,
  type Leftover,
  resolveHomeLayout,
} from "../loom/deletedThreads/leftovers.ts";
import * as ProjectionMaintenance from "../orchestration-v2/ProjectionMaintenance.ts";
import { DatabaseMissingError } from "../persistence/DatabaseMaintenance.ts";
import * as ManagedPolicy from "../policy/ManagedPolicy.ts";
import { readServerSettingsFromDisk } from "../serverSettings.ts";
import { projectLocationFlags, resolveCliAuthConfig } from "./config.ts";

/**
 * A read-only open of the database (no migrations, no writer) and the settings file read alone:
 * safe beside a running server, and it never prepares the home's directories.
 */
export const readOnlyListingLayer = (config: ServerConfig.ServerConfig["Service"]) =>
  Layer.mergeAll(
    ProjectionMaintenance.layer.pipe(
      Layer.provideMerge(NodeSqliteClient.layer({ filename: config.dbPath, readonly: true })),
    ),
    ManagedPolicy.layer.pipe(Layer.provideMerge(ServerConfig.layer(config))),
  );

export const listDeletedThreadsReadOnly = Effect.fn("cli.deletedThreads.list")(function* (
  config: ServerConfig.ServerConfig["Service"],
) {
  if (!(yield* (yield* FileSystem.FileSystem).exists(config.dbPath))) {
    return yield* new DatabaseMissingError({ path: config.dbPath });
  }
  return yield* Effect.gen(function* () {
    const layout = yield* resolveHomeLayout(config, yield* readServerSettingsFromDisk);
    return { layout, listing: yield* listDeletedThreads(layout) };
  }).pipe(Effect.provide(readOnlyListingLayer(config)));
});

const encodeJson = Schema.encodeSync(Schema.fromJsonString(Schema.Unknown));
const pad = (text: string | number, width: number) => String(text).padStart(width);
const sum = (items: ReadonlyArray<{ readonly bytes?: number }>) =>
  items.reduce((total, item) => total + (item.bytes ?? 0), 0);

export const deletedThreadsCommand = Command.make("deleted-threads", {
  ...projectLocationFlags,
  json: Flag.String("json").pipe(
    Flag.withDescription(
      "Also write every entry (kind, thread, action, target, bytes) to this file.",
    ),
    Flag.optional,
  ),
}).pipe(
  Command.withDescription(
    "List what Loom's cleanup would remove for deleted threads, and what it keeps and why. Read-only: safe while the server runs.",
  ),
  Command.withHandler((flags) =>
    Effect.gen(function* () {
      const config = yield* resolveCliAuthConfig(flags, yield* GlobalFlag.LogLevel, {
        quietLogs: true,
        prepareDirectories: false,
      });
      const { layout, listing } = yield* listDeletedThreadsReadOnly(config);
      const { selection } = listing;
      const groups = new Map<string, Array<Leftover>>();
      for (const item of selection.leftovers) {
        const key = `${LEFTOVER_KINDS[item.kind].padEnd(35)}${item.action.padEnd(14)}`;
        groups.set(key, [...(groups.get(key) ?? []), item]);
      }
      const lines = [
        `Home: ${layout.baseDir}    pi session folders: ${layout.piSessionDirs.join(", ")}`,
        `Threads from another Loom home in this database: ${selection.otherHome ?? "none"}`,
        `Deleted threads: ${listing.deleted}    held back by upstream: ${listing.heldBack}    already cleaned: ${listing.cleaned}    to clean: ${listing.toClean.length}`,
        "",
        `${"kind".padEnd(35)}${"action".padEnd(14)}${pad("items", 6)}${pad("bytes", 12)}`,
        ...Object.keys(LEFTOVER_KINDS).flatMap((kind) =>
          [...groups]
            .filter(([, items]) => items[0]!.kind === kind)
            .map(([key, items]) => {
              const bytes = items[0]!.action.startsWith("delete-f") ? pad(sum(items), 12) : "";
              return `${key}${pad(items.length, 6)}${bytes}`;
            }),
        ),
        "",
        `${"kept".padEnd(66)}${pad("items", 6)}${pad("bytes", 12)}`,
        ...Object.entries(KEPT_REASONS).map(([reason, { label }]) => {
          const items = selection.kept.filter((item) => item.reason === reason);
          const kinds = [...new Set(items.map((item) => LEFTOVER_KINDS[item.kind]))].join(", ");
          return `${`${label}${kinds === "" ? "" : ` (${kinds})`}`.padEnd(66)}${pad(items.length, 6)}${pad(sum(items), 12)}`;
        }),
        ...(selection.kept.length === 0 ? [] : ["", "kept files and rows:"]),
        ...selection.kept.map(
          (item) => `  ${KEPT_REASONS[item.reason].label}: ${item.target} (${item.threadId})`,
        ),
        "",
        `Could not inspect (a pass changes nothing for these threads): ${selection.inspectionFailures.length}`,
        ...selection.inspectionFailures.map(
          (failure) =>
            `  ${failure.error}: ${failure.path} (${failure.threadId ?? "every thread"})`,
        ),
      ];
      yield* Console.log(lines.join("\n"));
      if (Option.isSome(flags.json)) {
        yield* (yield* FileSystem.FileSystem).writeFileString(
          flags.json.value,
          `${encodeJson({
            home: layout.baseDir,
            piSessionDirs: layout.piSessionDirs,
            otherHome: selection.otherHome,
            deleted: listing.deleted,
            heldBack: listing.heldBack,
            cleaned: listing.cleaned,
            toClean: listing.toClean,
            leftovers: selection.leftovers,
            kept: selection.kept,
            inspectionFailures: selection.inspectionFailures,
          })}\n`,
        );
      }
    }),
  ),
);
