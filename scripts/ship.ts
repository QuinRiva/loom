#!/usr/bin/env node

// Mechanical ship sequence: catch up with origin/main, gate on checks, push, open the PR,
// merge, and delete the remote branch. The judgment parts (when to ship, PR framing,
// upstream-sync detection, real conflicts) live in docs/operations/shipping.md; this
// script encodes the steps and the footgun guards.

import * as NodeRuntime from "@effect/platform-node/NodeRuntime";
import * as NodeServices from "@effect/platform-node/NodeServices";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Command from "effect/cli/Command";
import * as Flag from "effect/cli/Flag";
import * as ChildProcess from "effect/process/ChildProcess";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import { MERGE_AUTHORITY_CEILING_ENV } from "@t3tools/shared/shipPolicy";

// The PR target for this fork. This clone has an `upstream` remote
// (pingdotgg/t3code); without pinning the default, `gh` resolves the PR base to
// the fork parent and fails with "No commits between…".
const SHIP_REPO = "QuinRiva/loom";
const PROTECTED_BRANCHES = ["main", "master", "HEAD"] as const;
const SHIP_KINDS = ["noticeable", "behind"] as const;
const CONTEXT_LIMITS_PATH = "apps/server/src/loom/prompt/agentContextLimits.json";
const AGENT_CONTEXT_TESTS = [
  "apps/server/src/provider/AgentContextBudget.test.ts",
  "apps/server/src/loom/prompt/agentContextLimit.test.ts",
];
export type ShipKind = (typeof SHIP_KINDS)[number];

export type ShipStepKind =
  | "set-default"
  | "commit"
  | "fetch"
  | "catch-up"
  | "check"
  | "context-limits"
  | "push"
  | "pr-create"
  | "pr-merge"
  | "pr-confirm"
  | "delete-branch";

export interface ShipStep {
  readonly kind: ShipStepKind;
  readonly title: string;
  readonly executable: string;
  readonly args: ReadonlyArray<string>;
}

export interface ShipPlanOptions {
  readonly branch: string;
  readonly message: string;
  readonly summary: string;
  readonly kind: ShipKind;
  readonly mergeOnly: boolean;
  readonly prOnly?: boolean | undefined;
  /** Title of the branch's already-open PR, which ship reuses instead of creating one. */
  readonly openPrTitle?: string | undefined;
  readonly title?: string | undefined;
  readonly body?: string | undefined;
}

export class ShipProtectedBranchError extends Schema.TaggedError<ShipProtectedBranchError>()(
  "ShipProtectedBranchError",
  {
    branch: Schema.String,
  },
) {
  override get message(): string {
    return `Refusing to ship from "${this.branch}": ship from a feature branch, never directly on main.`;
  }
}

export class ShipSummaryKindError extends Schema.TaggedError<ShipSummaryKindError>()(
  "ShipSummaryKindError",
  {
    problems: Schema.Array(Schema.String),
  },
) {
  override get message(): string {
    return [
      `Refusing to ship: ${[...this.problems, "--summary and --kind are required;"].join(" ")} the "Loom updated" toast lists them after the next deploy.`,
      '  --summary "<one line>"     what someone using Loom gets from this change, in their terms rather than the code\'s.',
      "  --kind noticeable|behind   noticeable if they would see or feel it while using Loom, behind if not.",
    ].join("\n");
  }
}

export class ShipUntrackedFilesError extends Schema.TaggedError<ShipUntrackedFilesError>()(
  "ShipUntrackedFilesError",
  {
    paths: Schema.Array(Schema.String),
  },
) {
  override get message(): string {
    return [
      "Refusing to ship: the commit step would publish these untracked files:",
      ...this.paths.map((path) => `  ${path}`),
      "Commit the ones that belong to the change by path (git add <path> && git commit),",
      "re-run with --include-untracked if every listed file belongs to it,",
      "or move or delete the strays.",
    ].join("\n");
  }
}

export class ShipContextLimitRaisedError extends Schema.TaggedError<ShipContextLimitRaisedError>()(
  "ShipContextLimitRaisedError",
  {
    raised: Schema.Array(Schema.String),
  },
) {
  override get message(): string {
    return [
      `Refusing to ship: this branch raises Loom's agent-context limits in ${CONTEXT_LIMITS_PATH} above origin/main's:`,
      ...this.raised.map((line) => `  ${line}`),
      "Raising a limit is Carl's decision. Pass --allow-context-increase only once he has approved this increase.",
    ].join("\n");
  }
}

export class ShipProcessError extends Schema.TaggedError<ShipProcessError>()("ShipProcessError", {
  operation: Schema.Literals(["spawn", "communicate"]),
  kind: Schema.String,
  executable: Schema.String,
  argumentCount: Schema.Number,
  cause: Schema.Defect(),
}) {
  override get message(): string {
    return `Ship step "${this.kind}" failed to ${this.operation} "${this.executable}".`;
  }
}

export class ShipStepExitError extends Schema.TaggedError<ShipStepExitError>()(
  "ShipStepExitError",
  {
    kind: Schema.String,
    executable: Schema.String,
    argumentCount: Schema.Number,
    exitCode: Schema.Number,
  },
) {
  override get message(): string {
    return `Ship step "${this.kind}" (${this.executable}) exited with code ${this.exitCode}.`;
  }
}

export class ShipCatchUpConflictError extends Schema.TaggedError<ShipCatchUpConflictError>()(
  "ShipCatchUpConflictError",
  {
    operation: Schema.Literals(["merge", "rebase"]),
    conflictingFiles: Schema.Array(Schema.String),
  },
) {
  override get message(): string {
    const files =
      this.conflictingFiles.length > 0 ? this.conflictingFiles.join(", ") : "(none reported)";
    return [
      `Catching up with origin/main (git ${this.operation} origin/main) hit a real merge conflict; aborted without guessing.`,
      `Conflicting files: ${files}.`,
      "Escalate to the orchestrator/human — resolving this needs goal context the ship",
      "script does not have. See docs/operations/shipping.md.",
    ].join(" ");
  }
}

export class ShipPrBaseError extends Schema.TaggedError<ShipPrBaseError>()("ShipPrBaseError", {
  number: Schema.Number,
  base: Schema.String,
}) {
  override get message(): string {
    return `Open PR #${this.number} targets "${this.base}", not main; ship would merge it there. Retarget it with \`gh pr edit ${this.number} --repo ${SHIP_REPO} --base main\` and re-run.`;
  }
}

export class ShipMergeNotConfirmedError extends Schema.TaggedError<ShipMergeNotConfirmedError>()(
  "ShipMergeNotConfirmedError",
  {
    state: Schema.String,
  },
) {
  override get message(): string {
    return `PR state is "${this.state}", not MERGED; leaving the remote branch in place.`;
  }
}

/**
 * Build the ordered mechanical ship sequence as data. Pure so the footgun guards
 * (never push main, never `--delete-branch`, always set-default, upstream-sync
 * branches skip the catch-up) are unit-testable without touching git/gh.
 */
export function planShipSteps(options: ShipPlanOptions): ReadonlyArray<ShipStep> {
  const title = options.openPrTitle ?? options.title ?? options.message.split("\n")[0] ?? "";
  // `loom-deploy` reads these back from the merge commit (`%(trailers:key=Loom-Summary)`), so they
  // must stay the last paragraph of the merge body.
  const trailers = `Loom-Summary: ${options.summary}\nLoom-Kind: ${options.kind}`;
  const prBody = [options.body?.trimEnd(), trailers].filter(Boolean).join("\n\n");

  const steps: ReadonlyArray<ShipStep> = [
    {
      kind: "set-default",
      title: `Pin PR target to ${SHIP_REPO} (not the upstream fork parent)`,
      executable: "gh",
      args: ["repo", "set-default", SHIP_REPO],
    },
    {
      kind: "commit",
      title: "Commit pending work",
      executable: "git",
      args: ["commit", "-m", options.message],
    },
    // Upstream-sync branches carry a `git merge upstream/main` commit and must be
    // merge-only — skip the catch-up entirely when --merge-only is set.
    ...(options.mergeOnly
      ? []
      : ([
          {
            kind: "fetch",
            title: "Fetch current origin/main",
            executable: "git",
            args: ["fetch", "origin", "main"],
          },
          {
            // The first command catchUpWithMain runs; the step decides merge, rebase or nothing.
            kind: "catch-up",
            title:
              "Catch up with origin/main: skip if already contained, merge if the branch carries a merge commit, else rebase",
            executable: "git",
            args: ["merge-base", "--is-ancestor", "origin/main", "HEAD"],
          },
        ] satisfies ReadonlyArray<ShipStep>)),
    {
      kind: "context-limits",
      title: "Gate: Loom's agent-context limits are not raised above origin/main's",
      executable: "git",
      args: ["show", `origin/main:${CONTEXT_LIMITS_PATH}`],
    },
    {
      // Format, lint, type errors and the Effect rules in one pass (DL-3507).
      kind: "check",
      title: "Gate: vp run check",
      executable: "vp",
      args: ["run", "check"],
    },
    {
      // An unmarked loom hunk in an upstream-owned file is invisible to every
      // audit and is silently dropped at the next cadence pull. Scoped to what
      // this branch changes; the whole-fork backlog is `--report`, not a gate.
      kind: "check",
      title: "Gate: unmarked-delta sweep",
      executable: "docs/upstream-sync/pull7-tools/unmarkedsweep.sh",
      args: [],
    },
    {
      // Measured here so the recorded figures are the caught-up tree's, the one that merges.
      kind: "check",
      title: "Gate: agent context (upstream's budget, Loom's limits)",
      executable: "vp",
      args: ["test", "run", ...AGENT_CONTEXT_TESTS],
    },
    {
      kind: "push",
      title: "Push branch and set upstream",
      executable: "git",
      // A re-ship of an already-pushed branch (an open PR) may have just been rebased.
      args: ["push", "--force-with-lease", "-u", "origin", "HEAD"],
    },
    {
      kind: "pr-create",
      title: "Open the PR into main",
      executable: "gh",
      args: ["pr", "create", "--base", "main", "--title", title, "--body", prBody],
    },
    {
      kind: "pr-merge",
      title: "Merge the PR",
      executable: "gh",
      // GitHub's default merge body is the PR title; keep it as the first line. `--admin`: a
      // Restrict-updates ruleset reports BLOCKED even to its bypass actor (cli/cli#13388).
      args: ["pr", "merge", "--merge", "--admin", "--body", `${title}\n\n${trailers}`],
    },
    {
      kind: "pr-confirm",
      title: "Confirm the merged state",
      executable: "gh",
      args: ["pr", "view", "--json", "state"],
    },
    // Explicit remote-branch delete AFTER a confirmed merge. Never
    // `gh pr merge --delete-branch`: these are shared-clone worktrees with main
    // checked out elsewhere, so it fails mid-way and leaves the branch undeleted.
    {
      kind: "delete-branch",
      title: "Delete the remote branch",
      executable: "git",
      args: ["push", "origin", "--delete", options.branch],
    },
  ];
  // --pr-only is the `human` merge-authority ceiling: stop at the open PR.
  const planned = options.prOnly
    ? steps.slice(
        0,
        steps.findIndex((step) => step.kind === "pr-merge"),
      )
    : steps;
  // A branch whose PR is already open (e.g. from an earlier --pr-only) reuses it.
  return options.openPrTitle !== undefined
    ? planned.filter((step) => step.kind !== "pr-create")
    : planned;
}

/**
 * Validate the user-facing summary and kind every shipped PR carries. Pure so the refusal is
 * unit-testable; runs before anything else so a refused ship has changed nothing.
 */
export function assertSummaryKind(
  summary: string | undefined,
  kind: string | undefined,
): Effect.Effect<{ readonly summary: string; readonly kind: ShipKind }, ShipSummaryKindError> {
  const line = summary?.trim() ?? "";
  const problems =
    summary === undefined && kind === undefined
      ? []
      : [
          summary === undefined
            ? "--summary is missing."
            : line === ""
              ? "--summary is empty."
              : "",
          /[\r\n]/.test(line) ? "--summary spans several lines." : "",
          kind === undefined
            ? "--kind is missing."
            : SHIP_KINDS.includes(kind as ShipKind)
              ? ""
              : `--kind "${kind}" is neither noticeable nor behind.`,
        ].filter(Boolean);
  return summary === undefined || kind === undefined || problems.length > 0
    ? Effect.fail(new ShipSummaryKindError({ problems }))
    : Effect.succeed({ summary: line, kind: kind as ShipKind });
}

/** Each limit on origin/main that the branch raises or removes, as `key: main → branch`. */
export function contextLimitIncreases(
  main: Readonly<Record<string, number>>,
  branch: Readonly<Record<string, number>>,
): ReadonlyArray<string> {
  return Object.entries(main).flatMap(([key, limit]) => {
    const next = branch[key];
    return next !== undefined && next <= limit ? [] : [`${key}: ${limit} → ${next ?? "removed"}`];
  });
}

/**
 * Reject shipping from a protected branch. Pure so the guard is unit-testable.
 */
export function assertShippableBranch(
  branch: string,
): Effect.Effect<string, ShipProtectedBranchError> {
  return PROTECTED_BRANCHES.includes(branch as (typeof PROTECTED_BRANCHES)[number])
    ? Effect.fail(new ShipProtectedBranchError({ branch }))
    : Effect.succeed(branch);
}

/** The step for display, JSON-quoting any argument with spaces so a multi-line --body reads as one. */
const commandLine = (step: ShipStep): string =>
  [
    step.executable,
    ...step.args.map((arg) => (/[\s"]/.test(arg) ? JSON.stringify(arg) : arg)),
  ].join(" ");

const collectStream = <E>(stream: Stream.Stream<Uint8Array, E>): Effect.Effect<string, E> =>
  stream.pipe(
    Stream.decodeText(),
    Stream.runFold(
      () => "",
      (acc, chunk) => acc + chunk,
    ),
  );

interface RunResult {
  readonly exitCode: number;
  readonly stdout: string;
  readonly stderr: string;
}

/**
 * Run one command. `capture` pipes stdout/stderr back as strings (for the steps
 * whose output the script inspects); otherwise stdio is inherited so the
 * operator sees git/gh/vp output live.
 */
const runProcess = Effect.fn("runProcess")(function* (
  kind: ShipStepKind | "inspect",
  executable: string,
  args: ReadonlyArray<string>,
  capture: boolean,
  cwd?: string,
) {
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const command = capture
    ? ChildProcess.make(executable, args, { cwd })
    : ChildProcess.make(executable, args, {
        cwd,
        stdin: "inherit",
        stdout: "inherit",
        stderr: "inherit",
      });
  const errorContext = { kind, executable, argumentCount: args.length } as const;
  const child = yield* spawner
    .spawn(command)
    .pipe(
      Effect.mapError(
        (cause) => new ShipProcessError({ ...errorContext, operation: "spawn", cause }),
      ),
    );

  if (!capture) {
    const exitCode = yield* child.exitCode.pipe(
      Effect.map(Number),
      Effect.mapError(
        (cause) => new ShipProcessError({ ...errorContext, operation: "communicate", cause }),
      ),
    );
    return { exitCode, stdout: "", stderr: "" } satisfies RunResult;
  }

  const [stdout, stderr, exitCode] = yield* Effect.all(
    [
      collectStream(child.stdout),
      collectStream(child.stderr),
      child.exitCode.pipe(Effect.map(Number)),
    ],
    { concurrency: "unbounded" },
  ).pipe(
    Effect.mapError(
      (cause) => new ShipProcessError({ ...errorContext, operation: "communicate", cause }),
    ),
  );
  return { exitCode, stdout, stderr } satisfies RunResult;
});

const runInherited = Effect.fn("runInherited")(function* (step: ShipStep) {
  yield* Console.log(`\n▸ ${step.title}\n  ${commandLine(step)}`);
  const result = yield* runProcess(step.kind, step.executable, step.args, false).pipe(
    Effect.scoped,
  );
  if (result.exitCode !== 0) {
    return yield* new ShipStepExitError({
      kind: step.kind,
      executable: step.executable,
      argumentCount: step.args.length,
      exitCode: result.exitCode,
    });
  }
});

const captureGit = Effect.fn("captureGit")(function* (args: ReadonlyArray<string>) {
  return yield* runProcess("inspect", "git", args, true).pipe(Effect.scoped);
});

const getCurrentBranch = Effect.fn("getCurrentBranch")(function* () {
  const result = yield* captureGit(["rev-parse", "--abbrev-ref", "HEAD"]);
  return result.stdout.trim();
});

const treeIsDirty = Effect.fn("treeIsDirty")(function* () {
  const result = yield* captureGit(["status", "--porcelain"]);
  return result.stdout.trim().length > 0;
});

const decodeOpenPrs = Schema.decodeUnknownEffect(
  Schema.fromJsonString(
    Schema.Array(
      Schema.Struct({
        number: Schema.Number,
        url: Schema.String,
        title: Schema.String,
        baseRefName: Schema.String,
      }),
    ),
  ),
);

const findOpenPr = Effect.fn("findOpenPr")(function* (branch: string) {
  const args = [
    "pr",
    "list",
    "--repo",
    SHIP_REPO,
    "--head",
    branch,
    "--state",
    "open",
    "--json",
    "number,url,title,baseRefName",
  ];
  const result = yield* runProcess("inspect", "gh", args, true).pipe(Effect.scoped);
  if (result.exitCode !== 0) {
    yield* Console.error(result.stderr);
    return yield* new ShipStepExitError({
      kind: "inspect",
      executable: "gh",
      argumentCount: args.length,
      exitCode: result.exitCode,
    });
  }
  const [pr] = yield* decodeOpenPrs(result.stdout);
  // gh pr merge merges into the PR's own base, but ship caught up and gated against main.
  if (pr !== undefined && pr.baseRefName !== "main") {
    return yield* new ShipPrBaseError({ number: pr.number, base: pr.baseRefName });
  }
  return Option.fromNullishOr(pr);
});

const runCommitStep = Effect.fn("runCommitStep")(function* (step: ShipStep) {
  if (!(yield* treeIsDirty())) {
    yield* Console.log("\n▸ Commit pending work\n  (working tree clean — nothing to commit)");
    return;
  }
  yield* runInherited({
    kind: "commit",
    title: "Stage all changes",
    executable: "git",
    args: ["add", "-A"],
  });
  yield* runInherited(step);
});

/**
 * Bring origin/main into the branch so the gate runs on a tree that contains it. A rebase drops
 * merge commits and replays the branch's own commits, re-raising every conflict a merge of main
 * already resolved, even when main is already an ancestor (git only no-ops a linear rebase). So:
 * nothing when main is contained, a merge when the branch carries a merge commit, else a rebase.
 */
export const catchUpWithMain = Effect.fn("catchUpWithMain")(function* (cwd?: string) {
  const git = (args: ReadonlyArray<string>, capture: boolean) =>
    runProcess("catch-up", "git", args, capture, cwd).pipe(Effect.scoped);
  const exitError = (args: ReadonlyArray<string>, exitCode: number) =>
    new ShipStepExitError({
      kind: "catch-up",
      executable: "git",
      argumentCount: args.length,
      exitCode,
    });

  const ancestorArgs = ["merge-base", "--is-ancestor", "origin/main", "HEAD"];
  const ancestor = yield* git(ancestorArgs, true);
  if (ancestor.exitCode === 0) {
    yield* Console.log("  origin/main is already in the branch; nothing to catch up.");
    return;
  }
  if (ancestor.exitCode !== 1) return yield* exitError(ancestorArgs, ancestor.exitCode);

  const mergesArgs = ["rev-list", "--merges", "origin/main..HEAD"];
  const merges = yield* git(mergesArgs, true);
  if (merges.exitCode !== 0) return yield* exitError(mergesArgs, merges.exitCode);
  const operation = merges.stdout.trim().length > 0 ? "merge" : "rebase";
  const args =
    operation === "merge" ? ["merge", "--no-edit", "origin/main"] : ["rebase", "origin/main"];
  yield* Console.log(`  git ${args.join(" ")}`);
  if ((yield* git(args, false)).exitCode === 0) return;

  // Anything beyond a clean merge or rebase: do not guess. Record the conflicting files,
  // abort, and escalate.
  const conflicted = yield* git(["diff", "--name-only", "--diff-filter=U"], true);
  const conflictingFiles = conflicted.stdout
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  yield* Console.log(`  git ${operation} --abort`);
  const abortArgs = [operation, "--abort"];
  const abort = yield* git(abortArgs, false);
  if (abort.exitCode !== 0) return yield* exitError(abortArgs, abort.exitCode);
  return yield* new ShipCatchUpConflictError({ operation, conflictingFiles });
});

const runContextLimitsStep = Effect.fn("runContextLimitsStep")(function* (
  step: ShipStep,
  allowIncrease: boolean,
) {
  yield* Console.log(`\n▸ ${step.title}\n  ${commandLine(step)}`);
  // A file missing on main has nothing to raise; one missing on the branch removes every limit.
  const limitsOf = (result: RunResult): Record<string, number> =>
    result.exitCode === 0 ? JSON.parse(result.stdout) : {};
  const raised = contextLimitIncreases(
    limitsOf(yield* captureGit(step.args)),
    limitsOf(yield* captureGit(["show", `HEAD:${CONTEXT_LIMITS_PATH}`])),
  );
  if (raised.length === 0) return;
  if (!allowIncrease) return yield* new ShipContextLimitRaisedError({ raised });
  yield* Console.log(`  raised with --allow-context-increase:\n    ${raised.join("\n    ")}`);
});

const runConfirmStep = Effect.fn("runConfirmStep")(function* (step: ShipStep) {
  yield* Console.log(`\n▸ ${step.title}\n  ${commandLine(step)}`);
  const result = yield* runProcess(step.kind, step.executable, step.args, true).pipe(Effect.scoped);
  if (result.exitCode !== 0) {
    return yield* new ShipStepExitError({
      kind: step.kind,
      executable: step.executable,
      argumentCount: step.args.length,
      exitCode: result.exitCode,
    });
  }
  // `gh pr merge` is silent on success in a piped shell, so confirm explicitly.
  const state = ((): string => {
    try {
      const parsed = JSON.parse(result.stdout) as { readonly state?: unknown };
      return typeof parsed.state === "string" ? parsed.state : "UNKNOWN";
    } catch {
      return "UNKNOWN";
    }
  })();
  yield* Console.log(`  state=${state}`);
  if (state !== "MERGED") {
    return yield* new ShipMergeNotConfirmedError({ state });
  }
});

const runShipStep = Effect.fn("runShipStep")(function* (
  step: ShipStep,
  allowContextIncrease: boolean,
) {
  switch (step.kind) {
    case "context-limits":
      return yield* runContextLimitsStep(step, allowContextIncrease);
    case "commit":
      return yield* runCommitStep(step);
    case "catch-up":
      yield* Console.log(`\n▸ ${step.title}\n  ${commandLine(step)}`);
      return yield* catchUpWithMain();
    case "pr-confirm":
      return yield* runConfirmStep(step);
    default:
      return yield* runInherited(step);
  }
});

export const runShip = Effect.fn("runShip")(function* (options: {
  readonly message: string;
  readonly summary?: string | undefined;
  readonly kind?: string | undefined;
  readonly mergeOnly: boolean;
  readonly prOnly: boolean;
  readonly title?: string | undefined;
  readonly body?: string | undefined;
  readonly dryRun: boolean;
  readonly includeUntracked: boolean;
  readonly allowContextIncrease: boolean;
}) {
  const { summary, kind } = yield* assertSummaryKind(options.summary, options.kind);
  const branch = yield* assertShippableBranch(yield* getCurrentBranch());
  const untracked = yield* captureGit(["ls-files", "-z", "--others", "--exclude-standard"]);
  const paths = untracked.stdout.split("\0").filter((path) => path.length > 0);
  if (paths.length > 0 && !options.includeUntracked) {
    return yield* new ShipUntrackedFilesError({ paths });
  }
  const openPr = yield* findOpenPr(branch);
  const steps = planShipSteps({
    branch,
    message: options.message,
    summary,
    kind,
    mergeOnly: options.mergeOnly,
    prOnly: options.prOnly,
    openPrTitle: Option.getOrUndefined(Option.map(openPr, (pr) => pr.title)),
    title: options.title,
    body: options.body,
  });

  if (Option.isSome(openPr)) {
    yield* Console.log(
      `Reusing open PR #${openPr.value.number} (${openPr.value.url}); not creating one.`,
    );
  }
  if (options.dryRun) {
    yield* Console.log(
      `Ship plan for "${branch}"${options.mergeOnly ? " (merge-only)" : ""}:\n  summary: ${summary}\n  kind: ${kind}`,
    );
    for (const step of steps) {
      yield* Console.log(`  • ${step.title}\n      ${commandLine(step)}`);
    }
    return;
  }

  yield* Console.log(
    `Shipping "${branch}"${options.mergeOnly ? " (merge-only)" : ""} → ${SHIP_REPO}`,
  );
  for (const step of steps) {
    yield* runShipStep(step, options.allowContextIncrease);
  }
  yield* Console.log(
    options.prOnly
      ? `\n✓ The PR for "${branch}" is open; not merged (--pr-only).`
      : `\n✓ Shipped "${branch}" and deleted the remote branch.`,
  );
});

export const shipCommand = Command.make(
  "ship",
  {
    message: Flag.String("message").pipe(
      Flag.withAlias("m"),
      Flag.withDescription(
        "Commit message for pending work; its first line is the PR title unless --title is given.",
      ),
    ),
    summary: Flag.String("summary").pipe(
      Flag.withDescription("One line on what someone using Loom gets from this change (required)."),
      Flag.optional,
    ),
    kind: Flag.String("kind").pipe(
      Flag.withDescription(
        "noticeable if a Loom user would see or feel it, else behind (required).",
      ),
      Flag.optional,
    ),
    title: Flag.String("title").pipe(
      Flag.withDescription("PR title (default: the first line of -m)."),
      Flag.optional,
    ),
    body: Flag.String("body").pipe(
      Flag.withDescription("PR body; the summary and kind trailers are appended to it."),
      Flag.optional,
    ),
    mergeOnly: Flag.Boolean("merge-only").pipe(
      Flag.withDescription(
        "Skip the fetch and catch-up with origin/main for an upstream-sync branch (a branch carrying a merge upstream/main commit must be merge-only).",
      ),
      Flag.withDefault(false),
    ),
    prOnly: Flag.Boolean("pr-only").pipe(
      Flag.withDescription(
        "Stop once the PR is open: no merge, no branch delete (the ceiling under human merge authority, or when the human will merge or close the PR).",
      ),
      Flag.withDefault(false),
    ),
    dryRun: Flag.Boolean("dry-run").pipe(
      Flag.withDescription("Print the ordered ship sequence without running git/gh/vp."),
      Flag.withDefault(false),
    ),
    includeUntracked: Flag.Boolean("include-untracked").pipe(
      Flag.withDescription(
        "Commit untracked files too; without it the ship refuses when any exist (gitignored paths are not counted).",
      ),
      Flag.withDefault(false),
    ),
    allowContextIncrease: Flag.Boolean("allow-context-increase").pipe(
      Flag.withDescription(
        "Ship a branch that raises a limit in agentContextLimits.json; pass it only once Carl has approved that increase.",
      ),
      Flag.withDefault(false),
    ),
  },
  ({
    message,
    summary,
    kind,
    title,
    body,
    mergeOnly,
    prOnly,
    dryRun,
    includeUntracked,
    allowContextIncrease,
  }) =>
    runShip({
      message,
      summary: Option.getOrUndefined(summary),
      kind: Option.getOrUndefined(kind),
      mergeOnly,
      // An instance merge ceiling forces --pr-only, whatever the caller passed.
      prOnly: prOnly || process.env[MERGE_AUTHORITY_CEILING_ENV] === "human",
      dryRun,
      includeUntracked,
      allowContextIncrease,
      title: Option.getOrUndefined(title),
      body: Option.getOrUndefined(body),
    }),
).pipe(
  Command.withDescription(
    "Land approved work on main (catch up → gate → push → PR → merge → delete). See docs/operations/shipping.md.",
  ),
);

if (import.meta.main) {
  Command.run(shipCommand, { version: "0.0.0" }).pipe(
    Effect.provide(NodeServices.layer),
    NodeRuntime.runMain,
  );
}
