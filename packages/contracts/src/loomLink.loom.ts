// What two Loom servers exchange over a link (plans/cross-environment-threads/plan.mdx §6): the
// inputs and results of the hidden `loom_link_*` tools. Both machines run the same build, so
// there is no compatibility layer; a mismatch reads as upstream's "update both environments".

import * as Schema from "effect/Schema";

import { GoalId, ThreadId } from "./baseSchemas.ts";
import { OrchestrationSearchThreadsInput, OrchestrationThreadSearchMatch } from "./threadSearch.ts";

export const LOOM_LINK_SEARCH_TOOL = "loom_link_search";

export const LoomLinkSearchInput = Schema.Struct({
  query: OrchestrationSearchThreadsInput.fields.query,
  limit: OrchestrationSearchThreadsInput.fields.limit,
  projectId: Schema.optionalKey(Schema.String),
  includeArchived: OrchestrationSearchThreadsInput.fields.includeArchived,
});
export type LoomLinkSearchInput = typeof LoomLinkSearchInput.Type;

/** A hit with its goal's title; report paths stay behind, being files on the other machine. */
export const LoomLinkSearchResult = Schema.Struct({
  rows: Schema.Array(
    Schema.Struct({
      match: OrchestrationThreadSearchMatch,
      goalTitle: Schema.NullOr(Schema.String),
    }),
  ),
});
export type LoomLinkSearchResult = typeof LoomLinkSearchResult.Type;

export const LOOM_LINK_CONSULT_TOOL = "loom_link_consult";

/**
 * One crossing of a consult: `start` (the target by `threadId` or `name`, the question, and the
 * asker's role; its title travels as the link's sender thread), then `poll` until answered, or
 * `cancel` when the asker's turn stops.
 */
export const LoomLinkConsultInput = Schema.Struct({
  action: Schema.Literals(["start", "poll", "cancel"]),
  threadId: Schema.optionalKey(Schema.String),
  name: Schema.optionalKey(Schema.String),
  question: Schema.optionalKey(Schema.String),
  askerRole: Schema.optionalKey(Schema.NullOr(Schema.String)),
  consultId: Schema.optionalKey(Schema.String),
});
export type LoomLinkConsultInput = typeof LoomLinkConsultInput.Type;

/** A thread an ambiguous name matched there; its worktree stays behind, being a path there. */
export const LoomLinkThreadCandidate = Schema.Struct({
  threadId: Schema.String,
  title: Schema.String,
  role: Schema.NullOr(Schema.String),
  status: Schema.String,
});

export const LoomLinkConsultStartResult = Schema.Union([
  Schema.Struct({
    status: Schema.Literal("candidates"),
    candidates: Schema.Array(LoomLinkThreadCandidate),
  }),
  Schema.Struct({
    status: Schema.Literal("started"),
    consultId: Schema.String,
    targetThreadId: ThreadId,
    targetTitle: Schema.String,
  }),
]);

/** `lost`: no such consult there, because that machine restarted (or forgot an unpolled one). */
export const LoomLinkConsultPollResult = Schema.Union([
  Schema.Struct({ status: Schema.Literal("running") }),
  Schema.Struct({ status: Schema.Literal("answered"), answer: Schema.String }),
  Schema.Struct({ status: Schema.Literal("lost") }),
]);
export type LoomLinkConsultPollResult = typeof LoomLinkConsultPollResult.Type;

export const LoomLinkConsultCancelResult = Schema.Struct({ status: Schema.Literal("cancelled") });

export const LoomLinkConsultResult = Schema.Union([
  ...LoomLinkConsultStartResult.members,
  ...LoomLinkConsultPollResult.members,
  LoomLinkConsultCancelResult,
]);
export type LoomLinkConsultResult = typeof LoomLinkConsultResult.Type;

export const LOOM_LINK_NOTIFY_TOOL = "loom_link_notify";

/**
 * One message to a thread there, by `threadId` or `name`; the sender's title travels as the link's
 * sender thread. The command id there derives from `recordId`, so a retried call lands once.
 * `cappedThreadIds`: targets the sender has reached its hourly cap for, refused once resolved.
 */
export const LoomLinkNotifyInput = Schema.Struct({
  threadId: Schema.optionalKey(Schema.String),
  name: Schema.optionalKey(Schema.String),
  message: Schema.String,
  senderRole: Schema.NullOr(Schema.String),
  recordId: Schema.String,
  cappedThreadIds: Schema.optionalKey(Schema.Array(Schema.String)),
});
export type LoomLinkNotifyInput = typeof LoomLinkNotifyInput.Type;

export const LoomLinkNotifyResult = Schema.Union([
  Schema.Struct({
    status: Schema.Literal("candidates"),
    candidates: Schema.Array(LoomLinkThreadCandidate),
  }),
  Schema.Struct({ status: Schema.Literal("capped"), targetThreadId: ThreadId }),
  /** `framedMessage`: the text the target read, for the sender's record. */
  Schema.Struct({
    status: Schema.Literal("sent"),
    targetThreadId: ThreadId,
    targetTitle: Schema.String,
    framedMessage: Schema.String,
    disposition: Schema.Literals(["started", "steered", "queued"]),
  }),
]);
export type LoomLinkNotifyResult = typeof LoomLinkNotifyResult.Type;

export const LOOM_LINK_HANDOFF_TOOL = "loom_link_handoff";

/**
 * A new goal and root there, started on `brief`; the sender's title travels as the link's sender
 * thread. The project is the one `project` names (title or id), else the one holding the
 * repository `repositoryKey` names. `clientRequestId` is scoped to the sending thread, so a retry
 * returns the same thread.
 */
export const LoomLinkHandoffInput = Schema.Struct({
  title: Schema.String,
  brief: Schema.String,
  description: Schema.String,
  project: Schema.optionalKey(Schema.String),
  repositoryKey: Schema.optionalKey(Schema.String),
  notDuplicateOf: Schema.optionalKey(Schema.Array(Schema.String)),
  clientRequestId: Schema.String,
});
export type LoomLinkHandoffInput = typeof LoomLinkHandoffInput.Type;

export const LoomLinkHandoffResult = Schema.Union([
  Schema.Struct({
    outcome: Schema.Literal("handed-off"),
    goalId: GoalId,
    threadId: ThreadId,
    title: Schema.String,
    projectTitle: Schema.String,
  }),
  /** Open threads there doing the same work, as the duplicate check judged; nothing was created. */
  Schema.Struct({
    outcome: Schema.Literal("duplicates"),
    duplicates: Schema.Array(
      Schema.Struct({
        threadId: ThreadId,
        title: Schema.String,
        goalTitle: Schema.NullOr(Schema.String),
        reason: Schema.String,
      }),
    ),
  }),
  /** No single project there matched (`ambiguous`: several did); its projects' titles. */
  Schema.Struct({
    outcome: Schema.Literal("no-project"),
    ambiguous: Schema.Boolean,
    projects: Schema.Array(Schema.String),
  }),
]);
export type LoomLinkHandoffResult = typeof LoomLinkHandoffResult.Type;
