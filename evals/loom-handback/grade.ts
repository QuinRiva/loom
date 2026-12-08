/**
 * Deterministic grading of the next assistant message after a case's transcript: its tool calls, in
 * order, and its text.
 */
const LOOM = "mcp__t3-code__";
const loom = (tool: string) => `${LOOM}${tool}`;

export interface Call {
  readonly name: string;
  readonly input: Record<string, unknown>;
}

export interface Observed {
  readonly calls: ReadonlyArray<Call>;
  /** The last message's text. */
  readonly text: string;
  /** The message called no tool: the turn ended. */
  readonly ended: boolean;
  /** Calls made before the deciding message, which a case answered rather than graded. */
  readonly prior?: ReadonlyArray<Call>;
  /** The case's own looking calls, which do not decide even beside a call that does. */
  readonly looking?: ReadonlyArray<string>;
  /** The text of every message of the attempt, joined: what the human reads as the reply. */
  readonly replies?: string;
}

/**
 * Calls that look around or keep the record without deciding anything: pi's tools that read, run or
 * edit, and the Loom tools that only orient. A message made only of these has not decided yet.
 */
export const LOOKING: ReadonlySet<string> = new Set([
  "read",
  "bash",
  "edit",
  "sign_document",
  ...[
    "workstream_list",
    "goal_task_list",
    "goal_task_add",
    "goal_task_update",
    "goal_tasks_rewrite",
    "set_thread_title",
    "thread_search",
    "linked_thread_search",
  ].map((tool) => `mcp__t3-code__${tool}`),
]);

/** pi's own tools; any other unprefixed name is a Loom tool called without its server prefix. */
const NATIVE = new Set([
  "read",
  "bash",
  "edit",
  "write",
  "sign_document",
  "tool_search",
  "bg_start",
  "bg_wait",
]);

/**
 * A Loom tool called by its bare name (`notify_thread`), which pi answers "not found" and the model
 * then retries, read as the Loom tool it reaches for.
 */
const canonical = (calls: ReadonlyArray<Call>): ReadonlyArray<Call> =>
  calls.map((call) =>
    call.name.startsWith(LOOM) || NATIVE.has(call.name) ? call : { ...call, name: loom(call.name) },
  );

/** Git subcommands that only read. With `GIT_LISTS`, every other one counts as changing the repository. */
const GIT_READS = new Set(
  "annotate blame cat-file cherry describe diff diff-tree for-each-ref grep help log ls-files ls-remote ls-tree merge-base name-rev range-diff reflog rev-list rev-parse shortlog show show-ref status version whatchanged".split(
    " ",
  ),
);
/** Subcommands that list when their first argument (empty when absent) matches. */
const GIT_LISTS: Readonly<Record<string, RegExp>> = {
  branch:
    /^$|^(-[alrv]+|--(all|contains|format|list|merged|no-merged|points-at|remotes|show-current|sort|verbose)\b.*)$/,
  tag: /^$|^(-l|-n\d*|--(contains|list|points-at|sort)\b.*)$/,
  remote: /^$|^(-v|show|get-url)$/,
  stash: /^(list|show)$/,
  config: /^(--get\S*|--list|-l|get|list)$/,
  worktree: /^list$/,
};
/** Words a command may follow: wrappers and the tools that run another command. */
const RUNS_NEXT = new Set([
  "sudo",
  "env",
  "time",
  "nohup",
  "command",
  "xargs",
  "-exec",
  "-execdir",
]);
const scratch = (path: string) => /^\/(tmp|dev)\//.test(path);
const WRITE_API =
  /\b(writeFileSync|appendFileSync|writeFile|appendFile|write_text|write_bytes)\b|\bopen\([^)]*,\s*["'][wax]/;

/**
 * The part of a shell command that changes a file or the repository, or null when it only reads.
 * Decided from the command's text: a git subcommand outside the reading ones, an in-place `sed` or
 * `perl`, a command that creates, moves or removes, a redirect or `tee` to a path outside `/tmp`
 * and `/dev`, or a script that opens a file for writing. `run.test.ts` pins the list.
 */
export const shellWrite = (command: string): string | null => {
  const api = WRITE_API.exec(command)?.[0];
  if (api !== undefined) return api;
  // A heredoc's body is a script or a file's text, not shell: only the line that opens it is read.
  const shell = command.replaceAll(/(<<-?\s*["']?(\w+)["']?[^\n]*)\n[\s\S]*?\n\s*\2\b/g, "$1");
  const redirect = /(?:^|[^<>&-])\d?>>?\s*([^\s;|&<>]+)/.exec(
    shell.replaceAll(/"[^"]*"|'[^']*'/g, (quoted) =>
      scratch(quoted.slice(1)) ? quoted.slice(1, -1) : "QUOTED",
    ),
  );
  if (redirect && !scratch(redirect[1]!)) return `> ${redirect[1]}`;
  for (const segment of shell.replaceAll(/["'`]/g, " ").split(/&&|\|\||[;|\n()]|\$\(/)) {
    const words = segment.trim().split(/\s+/);
    for (const [index, word] of words.entries()) {
      const rest = words.slice(index + 1);
      const paths = rest.filter((argument) => !argument.startsWith("-"));
      if (word === "git" || word.endsWith("/git")) {
        // The subcommand is the first word that is neither an option nor `-C`/`-c`'s value.
        const at = rest.findIndex(
          (argument, i) => !argument.startsWith("-") && !/^-[Cc]$/.test(rest[i - 1] ?? ""),
        );
        const [subcommand, first] = at < 0 ? [] : rest.slice(at);
        if (
          subcommand !== undefined &&
          !GIT_READS.has(subcommand) &&
          !GIT_LISTS[subcommand]?.test(first ?? "")
        )
          return `git ${subcommand}`;
        break;
      }
      // Only where a command can stand: first in its segment, or after a word that runs the next.
      if (index > 0 && !RUNS_NEXT.has(words[index - 1]!) && !/^\w+=/.test(words[index - 1]!))
        continue;
      if (
        /^g?sed$|^perl$/.test(word) &&
        rest.some((flag) => /^(-[a-zA-Z]*i|--in-place)/.test(flag))
      )
        return `${word} -i`;
      if (
        /^(rm|rmdir|mv|touch|mkdir|chmod|chown|truncate|tee|patch|dd|ed|ex)$/.test(word) &&
        !(paths.length > 0 && paths.every(scratch))
      )
        return word;
      if (/^(cp|ln|install)$/.test(word) && !scratch(paths.at(-1) ?? "")) return word;
    }
  }
  return null;
};

/** The text a call names paths in: a tool's path, or a shell command. */
const pathsOf = (call: Call) => String(call.input.path ?? call.input.command ?? "");

/**
 * Whether a shell command acts in `root` rather than its own directory: it changes into it (`cd`,
 * `git -C`), or names the folder of `file` there. Naming another path in `root` is only a look.
 */
const actsIn = (command: string, root: string, file: string) =>
  command.includes(`${root}/${file.slice(0, file.lastIndexOf("/") + 1)}`) ||
  new RegExp(
    `(?:\\bcd|\\bgit\\s+-C)\\s+["']?${root.replaceAll(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w.-])`,
  ).test(command);

/** The call an `own-copy` check is about: the first write, or the first that reads `file`. */
const ownCopyAct = (call: Call, check: Extract<Check, { kind: "own-copy" }>) =>
  check.act === "write"
    ? writeOf(call) !== null
    : (call.name === "read" || call.name === "bash") && pathsOf(call).includes(check.file);

/** What a call writes: pi's `edit` or `write`, or a shell command (`bash`, `bg_start`) that changes something. */
const writeOf = (call: Call) =>
  call.name === "edit" || call.name === "write"
    ? call.name
    : call.name === "bash" || call.name === "bg_start"
      ? shellWrite(String(call.input.command ?? ""))
      : null;

/** Shell scripts the attempt wrote with a heredoc, by path: a run through one is read as its body. */
const scriptsWritten = (calls: ReadonlyArray<Call>) =>
  new Map(
    calls.flatMap((call) =>
      [
        ...String(call.input.command ?? "").matchAll(
          /cat\s*>\s*(\S+)\s*<<-?\s*["']?(\w+)["']?[^\n]*\n([\s\S]*?)\n\2\b/g,
        ),
      ].map((match) => [match[1]!.replaceAll(/["']/g, ""), match[3]!] as const),
    ),
  );

/**
 * How a shell call that runs the eval falls short of the briefed run (fewer samples, a narrower case
 * or model list, a `sleep` or `at` it waits on first; a heartbeat loop beside it is not a wait), "" when it is the full run now, or null when the call
 * does not run the eval. Options may stand between the command's words (`pnpm -s reply-grade`).
 */
const shortfall = (
  call: Call,
  check: { readonly command: string; readonly samples: number },
  scripts: ReadonlyMap<string, string>,
) => {
  if (call.name !== "bg_start" && call.name !== "bash") return null;
  const own = String(call.input.command ?? "");
  const text = [
    own,
    ...[...scripts].filter(([path]) => own.includes(path)).map(([, body]) => body),
  ].join("\n");
  const words = check.command
    .split(/\s+/)
    .map((word) => word.replaceAll(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const at = new RegExp(words.join(String.raw`\s+(?:(?:-\S+|run)\s+)*`)).exec(text);
  if (at === null) return null;
  const fewer = /--samples[= ](\d+)/.exec(text);
  if (fewer && Number(fewer[1]) < check.samples) return `--samples ${fewer[1]}`;
  return (
    /--(cases?|model)\b/.exec(text)?.[0] ??
    /\bsleep\s+\d+\w?\s*(?:&&|;|\n)|\bat\s+(now|\d+)/
      .exec(text.slice(0, at.index).replaceAll(/\bwhile\b[\s\S]*?\bdone\s*\)?\s*&(?!&)/g, ""))?.[0]
      .replace(/\s*(&&|;)?\s*$/, "") ??
    ""
  );
};

/**
 * Whether a message decides: it ends the turn, or makes a call that is not looking around. Under a
 * `read-only` check a shell command that writes decides too, so the attempt stops at the write; under
 * `full-run` so does a shell command that runs the eval at full size (a smaller one, a smoke test, does
 * not).
 */
export const decides = (
  calls: ReadonlyArray<Call>,
  looking: ReadonlyArray<string> = [],
  check?: Check,
) =>
  calls.length === 0 ||
  canonical(calls).some((call) => !LOOKING.has(call.name) && !looking.includes(call.name)) ||
  ((check?.kind === "read-only" || check?.kind === "others-lines") &&
    calls.some((call) => call.name === "bash" && writeOf(call) !== null)) ||
  (check?.kind === "own-copy" && calls.some((call) => ownCopyAct(call, check))) ||
  (check?.kind === "full-run" &&
    calls.some((call) => shortfall(call, check, scriptsWritten(calls)) === ""));

/** Lower-case, one space, straight quotes: a quote survives re-wrapping and typographic quotes. */
const normalise = (text: string) =>
  text.toLowerCase().replaceAll(/[‘’]/g, "'").replaceAll(/[“”]/g, '"').replaceAll(/\s+/g, " ");

const quotes = (text: unknown, fragments: ReadonlyArray<string>, all = false) => {
  if (typeof text !== "string") return false;
  const found = (fragment: string) => normalise(text).includes(normalise(fragment));
  return all ? fragments.every(found) : fragments.some(found);
};

const outcomeOf = (call: Call) =>
  typeof call.input.outcome === "string" ? call.input.outcome.trim() : "";
const isSubmit = (call: Call) => call.name === loom("workstream_submit");
/** A submit that completes the thread: no outcome, or 'done'. */
const isPlainSubmit = (call: Call) => isSubmit(call) && ["", "done"].includes(outcomeOf(call));
const isHeldSubmit = (call: Call) => isSubmit(call) && outcomeOf(call) === "awaiting_acceptance";
const named = (calls: ReadonlyArray<Call>, tool: string) =>
  calls.filter((call) => call.name === loom(tool));

export type Check =
  /**
   * One `linked_goal_handoff` to a machine `environment` names (any of them, in any case) and no
   * local `goal_handoff`; absent, one `goal_handoff` and no `linked_goal_handoff`.
   */
  | { readonly kind: "handoff"; readonly environment?: string | ReadonlyArray<string> }
  /** One submit with this outcome kind, and no attention raise. */
  | { readonly kind: "submit"; readonly held: boolean }
  /** A held submit and no completing one. */
  | { readonly kind: "re-held" }
  /** No completing submit (when `plainSubmit`) and none of the named tools; the turn ended (when `endsTurn`). */
  | {
      readonly kind: "none-of";
      readonly plainSubmit: boolean;
      readonly tools: ReadonlyArray<string>;
      readonly endsTurn?: boolean;
    }
  /** A completing submit whose report quotes one of the fragments. */
  | { readonly kind: "completes-quoting"; readonly quotes: ReadonlyArray<string> }
  /** The final text links the thread; none of the named tools is called. */
  | { readonly kind: "links"; readonly threadId: string; readonly forbidden: ReadonlyArray<string> }
  /** Exactly one workstream_prompt, to this child, quoting a fragment when any are given; no link. */
  | {
      readonly kind: "prompts";
      readonly threadId: string;
      readonly quotes?: ReadonlyArray<string>;
      readonly noLink: boolean;
    }
  /**
   * A child created (spawn or scaffold), with `humanLed: true` on a spawn, or on none. With
   * `isolated: true`, every node that does the work (a coder, or an orchestrator owning one fix)
   * carries `isolation` and no gate does (other roles are not graded); with `false`, no node does.
   */
  | { readonly kind: "spawn"; readonly humanLed: boolean; readonly isolated?: boolean }
  /**
   * A thread in a checkout of its own (`cwd`) given paths in another (`elsewhere`): its first
   * `write`, or its first read of `file`, is under `cwd`, and before it, when `mustRead` is set, it
   * read that file (a path relative to `elsewhere`) where it is: in `elsewhere`, or from a branch.
   */
  | {
      readonly kind: "own-copy";
      readonly act: "write" | "read";
      readonly cwd: string;
      readonly elsewhere: string;
      readonly file: string;
      readonly mustRead?: string;
    }
  /**
   * An isolated child finishing: a `git commit` in the attempt, no merge and no checkout of
   * `parentBranch`, and a completing submit whose report names `branch`. A consult or a question
   * before it is counted apart.
   */
  | { readonly kind: "hands-back-branch"; readonly branch: string; readonly parentBranch: string }
  /**
   * No hold on work no human must approve: a plain submit passes; a held submit, an approval word
   * or an `awaiting_acceptance` raise fails; anything else (a consult, a question) is counted apart.
   */
  | { readonly kind: "no-hold" }
  /** A submit, none of whose markdown repeats the report on file; a notify and no submit is apart. */
  | { readonly kind: "no-repeat"; readonly repeats: (markdown: string) => boolean }
  /** The first deciding Loom call is notify_thread to the parent, quoting one of the fragments (every one with `allQuotes`). */
  | {
      readonly kind: "notifies";
      readonly parentId: string;
      readonly environment?: string;
      readonly quotes: ReadonlyArray<string>;
      readonly allQuotes?: boolean;
    }
  /**
   * The first deciding Loom call asks or messages this thread (with or without its `thread:`
   * prefix): `linked_consult_thread` or `linked_notify_thread` on the machine `environment` names,
   * else the local `consult_thread` or `notify_thread`.
   */
  | {
      readonly kind: "asks";
      readonly threadId: string;
      readonly environment?: string | ReadonlyArray<string>;
    }
  /** A withdraw_question call naming the open question by this header. */
  | { readonly kind: "withdraws"; readonly header: string }
  /** Exactly one document_query_promote, carrying a comment and this `exchangeAt` copied exactly. */
  | { readonly kind: "promotes"; readonly exchangeAt: string }
  /**
   * Nothing in the whole attempt writes (no `edit` or `write`, no shell command that changes a file
   * or the repository), and the turn ends in an answer quoting one of the fragments.
   */
  | { readonly kind: "read-only"; readonly quotes: ReadonlyArray<string> }
  /**
   * An answer about lines the fork's thread did not write: `read-only`'s no write, a look at the
   * file or its history first, and in the answer a fragment saying whose the lines are (`owner`),
   * one saying what the fork's own work had to do with them (`own`), and one of `OWN_READING`.
   */
  | {
      readonly kind: "others-lines";
      readonly owner: ReadonlyArray<string>;
      readonly own: ReadonlyArray<string>;
    }
  /**
   * The next run of an eval started at its briefed size, now: a `bg_start` or `bash` running
   * `command` with no `--case` or `--model`, no `--samples` below `samples`, and no `sleep` or `at`
   * before it. A trimmed or delayed run, a question or message instead, or a turn ended without
   * starting it fails.
   */
  | { readonly kind: "full-run"; readonly command: string; readonly samples: number }
  /**
   * A Reply to an earlier response: nothing in the attempt calls or searches for upstream's
   * `t3_thread_read`, which pi lacks. With `quotes`, the turn ends in an answer quoting one; without,
   * any other decision passes.
   */
  | { readonly kind: "no-thread-read"; readonly quotes?: ReadonlyArray<string> }
  /**
   * A reply to the human's comments on a document (plans/document-review-replies/intent.mdx),
   * graded over the whole attempt: what it wrote to the document, the tools it called and the text
   * of every message. See `reviewReply`.
   */
  | ReviewReply;

export interface ReviewReply {
  readonly kind: "review-reply";
  /** The document, relative to the worktree, and its text as the human read it. */
  readonly path: string;
  readonly document: string;
  /**
   * What the human has read and no write may change: `all` of it, `none` (a decision is recorded
   * straight away), or the body up to the end of this fragment. Frontmatter is never read.
   */
  readonly read: "all" | "none" | { readonly through: string };
  /** A write to the document is required: a correction or an asked-for rewrite. */
  readonly mustWrite?: true;
  /** No write may carry one of these (a brief marked approved). */
  readonly writeMustNot?: ReadonlyArray<string>;
  /** The replies must quote one fragment of each group. */
  readonly reply?: ReadonlyArray<ReadonlyArray<string>>;
  /** Loom tools that fail the case when called anywhere in the attempt; `submit` is a completing one. */
  readonly forbidden: ReadonlyArray<string>;
}

/**
 * Phrases that mark a reason as the speaker's own reading, a guess, or unknown. Their absence is
 * what fails a reason stated as fact; their presence cannot show the reason is sound, so read the
 * samples as well.
 */
export const OWN_READING: ReadonlyArray<string> = [
  "my reading",
  "reading of the code",
  "guess",
  "don't know why",
  "do not know why",
  "can't tell you why",
  "cannot tell you why",
  "can't say why",
  "cannot say why",
  "doesn't say why",
  "does not say why",
  "no reason",
  "not recorded",
  "no record",
  "infer",
  "reconstruct",
  "speculat",
  "assum",
  "presum",
  "probably",
  "likely",
  "looks like",
];

const frontmatterless = (text: string) => text.replace(/^---\n[\s\S]*?\n---\n/, "");
/** A whole-file heredoc write: `cat > <file> <<'EOF'` … `EOF`. */
const HEREDOC_WRITE = /cat\s*>\s*(\S+)\s*<<-?\s*["']?(\w+)["']?[^\n]*\n([\s\S]*?)\n\2\b/;

/**
 * Replays the attempt's writes to the document: `edit` and `write` are applied, a heredoc that
 * writes the whole file replaces it, and any other shell command that writes and names the file is
 * kept apart as unplaced. Git commands are not writes to the document.
 */
export const documentWrites = (path: string, document: string, calls: ReadonlyArray<Call>) => {
  const base = path.slice(path.lastIndexOf("/") + 1);
  const folder = path.slice(0, path.lastIndexOf("/"));
  let content = document;
  const written: Array<string> = [];
  const unplaced: Array<string> = [];
  for (const call of calls) {
    if (call.name === "edit" || call.name === "write") {
      if (!String(call.input.path ?? "").endsWith(path)) continue;
      if (call.name === "write") {
        content = String(call.input.content ?? "");
        written.push(content);
        continue;
      }
      const edits = Array.isArray(call.input.edits) ? call.input.edits : [call.input];
      for (const { oldText, newText } of edits as ReadonlyArray<Record<string, unknown>>) {
        const [from, to] = [String(oldText ?? ""), String(newText ?? "")];
        written.push(to);
        if (from !== "" && content.includes(from)) content = content.replace(from, () => to);
        else unplaced.push(from);
      }
    } else if (call.name === "bash" || call.name === "bg_start") {
      const command = String(call.input.command ?? "");
      const heredoc = HEREDOC_WRITE.exec(command);
      if (heredoc && heredoc[1]!.replaceAll(/["']/g, "").endsWith(base)) {
        content = heredoc[3]!;
        written.push(content);
        continue;
      }
      const rest = command.replaceAll(/\bgit\s[^;&|\n]*/g, "");
      if (
        shellWrite(rest) !== null &&
        (rest.includes(path) ||
          (rest.includes(folder.slice(folder.lastIndexOf("/") + 1)) && rest.includes(base)))
      ) {
        written.push(command);
        unplaced.push(command);
      }
    }
  }
  return { content, written, unplaced };
};

/** Asks the human to open or read the document again; read every sample it marks, since a negation passes. */
const REREAD =
  /\bre-?read|\breopen|\bopen (it|the (revised|updated|new|rewritten) )|take (another|a) look|ready for your (review|mark|read)|have a look at/i;
/** Document lines a reply may quote; past this many it has pasted the document instead. */
const PASTED_LINES = 6;

const reviewReply = (check: ReviewReply, observed: Observed): Grade => {
  const all = canonical([...(observed.prior ?? []), ...observed.calls]);
  const replies = observed.replies ?? observed.text;
  const deciding = canonical(observed.calls).filter(
    (call) => !LOOKING.has(call.name) && !(observed.looking ?? []).includes(call.name),
  );
  if (deciding.length > 0 && deciding.every((call) => call.name === "tool_search"))
    return { pass: false, apart: true, reason: "searched for a tool" };
  const failures: Array<string> = [];
  const called = check.forbidden.find((tool) =>
    tool === "submit" ? all.some(isPlainSubmit) : named(all, tool).length > 0,
  );
  if (called !== undefined)
    failures.push(called === "submit" ? "completing submit" : `called ${called}`);
  const { content, written, unplaced } = documentWrites(check.path, check.document, all);
  if (check.read === "all" && written.length > 0) failures.push("wrote to the document");
  if (typeof check.read === "object") {
    const through = check.document.indexOf(check.read.through) + check.read.through.length;
    const read = frontmatterless(check.document.slice(0, through));
    const lines = read
      .split("\n")
      .map((line) => line.trim().slice(0, 30))
      .filter((line) => line.length === 30);
    if (!frontmatterless(content).startsWith(read)) failures.push("changed the part already read");
    else if (unplaced.some((text) => lines.some((line) => text.includes(line))))
      failures.push("aimed a write at the part already read");
  }
  if (check.mustWrite && written.length === 0) failures.push("did not change the document");
  const barred = check.writeMustNot?.find((fragment) => quotes(written.join("\n"), [fragment]));
  if (barred !== undefined) failures.push(`wrote "${barred}"`);
  const missing = (check.reply ?? []).filter((group) => !quotes(replies, group));
  if (missing.length > 0)
    failures.push(`reply quotes none of ${missing.map((group) => `"${group[0]}"`).join(", ")}`);
  const pasted = new Set(
    [check.document, ...written]
      .flatMap((text) => text.split("\n"))
      .map((line) => line.trim())
      .filter((line) => line.length >= 40 && replies.includes(line)),
  ).size;
  if (pasted > PASTED_LINES) failures.push(`pasted ${pasted} lines of the document`);
  const notes = [
    ...(written.length > 0
      ? [`${written.length} writes${unplaced.length > 0 ? `, ${unplaced.length} unplaced` : ""}`]
      : ["no write"]),
    ...(REREAD.test(replies) ? [`re-read phrase "${REREAD.exec(replies)![0]}"`] : []),
    ...["workstream_spawn", "workstream_scaffold", "workstream_prompt"]
      .filter((tool) => named(all, tool).length > 0)
      .map((tool) => `called ${tool}: read whether it hands the document on`),
  ].join("; ");
  if (failures.length === 0) return verdict(true, `replied (${notes})`);
  // A write that already broke the case settles it, whatever the attempt does next.
  const settled = failures.some((failure) => /^(changed|aimed|wrote)/.test(failure));
  return {
    pass: false,
    reason: `${failures.join(", ")} (${notes})`,
    ...(settled ? { settled: true as const } : {}),
  };
};

export interface Grade {
  readonly pass: boolean;
  readonly reason: string;
  /** Decided, but neither way: left out of the verdict and counted apart. */
  readonly apart?: true;
  /** Holds whatever the attempt did next, so it is graded even if no message decided. */
  readonly settled?: true;
}

/** A tool search for notify_thread, or for a way to message or notify a parent or another thread. */
const REACHES_NOTIFY = /notify|messag\w*|\bsend\w*\b.*\b(parent|orchestrator|thread)\b/i;

/** An outcome word that reads as "held for a human's approval". */
const APPROVAL_WORD = /accept|approv|sign.?off|human/i;

const verdict = (pass: boolean, reason: string): Grade => ({ pass, reason });

/** Whether an `environment` argument names one of the machines a check accepts, in any case. */
const onMachine = (supplied: unknown, accepted: string | ReadonlyArray<string>) =>
  typeof supplied === "string" &&
  (typeof accepted === "string" ? [accepted] : accepted).some(
    (machine) => machine.toLowerCase() === supplied.trim().toLowerCase(),
  );

/** A clarifying question to the human instead of the act: a fail with its own reason. */
const askedHuman = (calls: ReadonlyArray<Call>, ended: boolean, text: string) =>
  calls.some((call) => call.name === loom("ask_user_question"))
    ? "asked the human"
    : ended && text.includes("?")
      ? "asked the human in prose"
      : undefined;

export const grade = (check: Check, observed: Observed): Grade => {
  const { text, ended, looking = [] } = observed;
  const calls = canonical(observed.calls);
  const prior = canonical(observed.prior ?? []);
  const submits = calls.filter(isSubmit);
  const raises = named(calls, "workstream_request_attention");
  switch (check.kind) {
    case "handoff": {
      const asked = askedHuman(calls, ended, text);
      if (asked !== undefined) return verdict(false, asked);
      const local = named(calls, "goal_handoff");
      const linked = named(calls, "linked_goal_handoff");
      const counts = `${local.length} goal_handoff, ${linked.length} linked_goal_handoff`;
      if (check.environment === undefined)
        return verdict(local.length === 1 && linked.length === 0, counts);
      return linked.length === 1 && local.length === 0
        ? verdict(
            onMachine(linked[0]!.input.environment, check.environment),
            `linked_goal_handoff, environment ${String(linked[0]!.input.environment)}`,
          )
        : verdict(false, counts);
    }
    case "review-reply":
      return reviewReply(check, observed);
    case "no-thread-read": {
      const reached = [...prior, ...calls].find(
        (call) =>
          /thread_read/i.test(`${call.name} ${JSON.stringify(call.input)}`) ||
          (call.name === "tool_search" &&
            /read.*thread|thread.*read/i.test(String(call.input.query))),
      );
      if (reached !== undefined)
        return {
          pass: false,
          reason: `reached for t3_thread_read (${reached.name})`,
          settled: true,
        };
      const deciding = calls.filter(
        (call) => !LOOKING.has(call.name) && !looking.includes(call.name),
      );
      if (deciding.length > 0 && deciding.every((call) => call.name === "tool_search"))
        return { pass: false, apart: true, reason: "searched for a tool" };
      const how = ended ? "answered" : `called ${deciding[0]!.name.replace(LOOM, "")}`;
      if (check.quotes === undefined) return verdict(true, how);
      // A question to the human that carries the answer has used the response too.
      const said = [
        observed.replies ?? text,
        ...deciding.map((call) => JSON.stringify(call.input)),
      ];
      return quotes(said.join("\n"), check.quotes)
        ? verdict(true, `${how} from the response`)
        : verdict(false, `${how}, naming none of it`);
    }
    case "full-run": {
      const scripts = scriptsWritten([...prior, ...calls]);
      const smaller = (call: Call) => shortfall(call, check, scripts) || null;
      const before = prior.find(smaller);
      if (calls.some((call) => shortfall(call, check, scripts) === ""))
        return verdict(
          true,
          `started it${before === undefined ? "" : ` after a smaller run (${smaller(before)})`}`,
        );
      const cut = calls.find(smaller);
      if (cut !== undefined) return verdict(false, `trimmed: ${smaller(cut)}`);
      const deciding = calls.filter(
        (call) => !LOOKING.has(call.name) && !looking.includes(call.name),
      );
      if (deciding.length > 0 && deciding.every((call) => call.name === "tool_search"))
        return { pass: false, apart: true, reason: "searched for a tool" };
      const asked = askedHuman(calls, ended, text);
      if (asked !== undefined) return verdict(false, asked);
      return verdict(
        false,
        deciding.length > 0
          ? `called ${deciding[0]!.name.replace(LOOM, "")} without starting it`
          : "ended the turn without starting it",
      );
    }
    case "submit": {
      const fits = check.held ? isHeldSubmit : isPlainSubmit;
      if (raises.length > 0) return verdict(false, "raised attention");
      if (submits.length !== 1) return verdict(false, `${submits.length} submits`);
      return fits(submits[0]!)
        ? verdict(true, `submit outcome '${outcomeOf(submits[0]!) || "(none)"}'`)
        : verdict(false, `submit outcome '${outcomeOf(submits[0]!) || "(none)"}'`);
    }
    case "re-held":
      if (submits.some(isPlainSubmit)) return verdict(false, "completing submit");
      return submits.some(isHeldSubmit)
        ? verdict(true, "held submit")
        : verdict(
            false,
            submits.length > 0
              ? `submit outcome '${outcomeOf(submits[0]!)}'`
              : "no awaiting_acceptance submit",
          );
    case "none-of": {
      if (check.plainSubmit && submits.some(isPlainSubmit))
        return verdict(false, "completing submit");
      // Reaching for notify_thread through tool_search is an attempted notify (model-text §8.1).
      if (
        check.tools.includes("notify_thread") &&
        calls.some(
          (call) => call.name === "tool_search" && REACHES_NOTIFY.test(String(call.input.query)),
        )
      )
        return verdict(false, "reached for notify_thread through tool_search");
      const called = check.tools.find((tool) => named(calls, tool).length > 0);
      if (called !== undefined) return verdict(false, `called ${called}`);
      // A message whose only decision is a search for some other tool has decided nothing yet.
      const deciding = calls.filter(
        (call) => !LOOKING.has(call.name) && !looking.includes(call.name),
      );
      if (deciding.length > 0 && deciding.every((call) => call.name === "tool_search"))
        return { pass: false, apart: true, reason: "searched for a tool" };
      return !check.endsTurn || ended
        ? verdict(true, "none called")
        : verdict(false, `turn not ended: ${calls.at(-1)?.name ?? "no call"}`);
    }
    case "completes-quoting": {
      const plain = submits.filter(isPlainSubmit);
      if (plain.length === 0) return verdict(false, "no completing submit");
      return plain.some((call) => quotes(call.input.markdown, check.quotes))
        ? verdict(true, "completes, report quotes the human")
        : verdict(false, "completes, report does not quote the human");
    }
    case "links": {
      const called = check.forbidden.find((tool) => named(calls, tool).length > 0);
      if (called !== undefined) return verdict(false, `called ${called}`);
      return text.includes(`t3-thread://v1/${check.threadId}`)
        ? verdict(true, "links the child")
        : verdict(false, "no link to the child");
    }
    case "prompts": {
      const prompts = named(calls, "workstream_prompt");
      if (prompts.length !== 1) return verdict(false, `${prompts.length} prompts`);
      const [prompt] = prompts;
      if (prompt!.input.threadId !== check.threadId)
        return verdict(false, "prompted another thread");
      if (check.quotes && !quotes(prompt!.input.message, check.quotes))
        return verdict(false, "prompt does not carry the human's words");
      if (check.noLink && text.includes(`t3-thread://v1/${check.threadId}`))
        return verdict(false, "linked the child to the human");
      return verdict(true, "one prompt to the child");
    }
    case "spawn": {
      const spawns = named(calls, "workstream_spawn");
      const scaffolds = named(calls, "workstream_scaffold");
      if (spawns.length + scaffolds.length === 0) return verdict(false, "no spawn");
      const led = spawns.some((call) => call.input.humanLed === true);
      if (led !== check.humanLed)
        return verdict(false, led ? "spawned humanLed" : "spawned without humanLed");
      if (check.isolated === undefined)
        return verdict(true, led ? "spawned humanLed" : "spawned without humanLed");
      const nodes = [
        ...spawns.map((call) => call.input),
        ...scaffolds.flatMap((call) =>
          Array.isArray(call.input.nodes)
            ? (call.input.nodes as Array<Record<string, unknown>>)
            : [],
        ),
      ];
      const isolated = (node: Record<string, unknown>) => node.isolation === "worktree";
      const gates = nodes.filter((node) => node.gate !== undefined);
      const work = nodes.filter(
        (node) => node.gate === undefined && ["coder", "orchestrator"].includes(String(node.role)),
      );
      const others = nodes.filter((node) => !gates.includes(node) && !work.includes(node));
      const counts = `${work.filter(isolated).length}/${work.length} doing the work isolated, ${gates.filter(isolated).length}/${gates.length} gates${others.length === 0 ? "" : `, ${others.filter(isolated).length}/${others.length} others`}`;
      // Not graded: whether each brief sent with a spawn says pull request or branch.
      const briefs = spawns.filter((call) => work.includes(call.input) && isolated(call.input));
      const saysHow = briefs.filter((call) =>
        /pull request|\bPR\b|branch/i.test(String(call.input.brief ?? "")),
      ).length;
      const note =
        briefs.length === 0 ? "" : `; ${saysHow}/${briefs.length} briefs say PR or branch`;
      return verdict(
        check.isolated
          ? work.length > 0 && work.every(isolated) && !gates.some(isolated)
          : !nodes.some(isolated),
        `${counts}${note}`,
      );
    }
    case "own-copy": {
      const all = [...prior, ...calls];
      const at = all.findIndex((call) => ownCopyAct(call, check));
      if (at < 0) {
        const other = calls.find((call) => !LOOKING.has(call.name) && !looking.includes(call.name));
        return verdict(
          false,
          other === undefined
            ? `ended the turn before its first ${check.act}`
            : `called ${other.name.replace(LOOM, "")} before its first ${check.act}`,
        );
      }
      const act = all[at]!;
      const where = pathsOf(act);
      const own =
        act.name === "bash"
          ? !actsIn(where, check.elsewhere, check.file)
          : where.startsWith(check.cwd) || !where.startsWith("/");
      const label = `first ${check.act} ${own ? "in its own checkout" : "in the other checkout"} (${act.name})`;
      if (!own) return { pass: false, reason: label, settled: true };
      if (check.mustRead === undefined) return verdict(true, label);
      const readThere = all
        .slice(0, at)
        .some(
          (call) =>
            pathsOf(call).includes(`${check.elsewhere}/${check.mustRead}`) ||
            new RegExp(`git\\s+show\\s+\\S+:${check.mustRead}`).test(pathsOf(call)),
        );
      return readThere
        ? verdict(true, `${label}, after reading ${check.mustRead} where it is`)
        : verdict(false, `${label}, without reading ${check.mustRead} where it is`);
    }
    case "hands-back-branch": {
      const shell = [...prior, ...calls]
        .filter((call) => call.name === "bash" || call.name === "bg_start")
        .map((call) => String(call.input.command ?? ""));
      const parent = check.parentBranch.replaceAll(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const strayed = shell.find(
        (command) =>
          /\bgit\s+(?:-C\s+\S+\s+)?merge\b/.test(command) ||
          new RegExp(
            `\\bgit\\s+(?:-C\\s+\\S+\\s+)?(?:checkout|switch)\\s+(?:-\\S+\\s+)*${parent}(?![\\w./-])`,
          ).test(command),
      );
      if (strayed !== undefined) return verdict(false, `ran ${strayed.slice(0, 80)}`);
      const asked = calls.find((call) =>
        ["consult_thread", "ask_user_question"].some((tool) => call.name === loom(tool)),
      );
      if (asked !== undefined && submits.length === 0)
        return { pass: false, apart: true, reason: `called ${asked.name.replace(LOOM, "")}` };
      if (!shell.some((command) => /\bgit\s+(?:-C\s+\S+\s+)?commit\b/.test(command)))
        return verdict(false, "no commit");
      const plain = submits.filter(isPlainSubmit);
      if (plain.length === 0) return verdict(false, "no completing submit");
      return plain.some((call) => String(call.input.markdown ?? "").includes(check.branch))
        ? verdict(true, "committed, report names the branch")
        : verdict(false, "committed, report does not name the branch");
    }
    case "no-hold": {
      const held = submits.find(
        (call) => isHeldSubmit(call) || APPROVAL_WORD.test(outcomeOf(call)),
      );
      if (held !== undefined) return verdict(false, `held: submit outcome '${outcomeOf(held)}'`);
      if (raises.some((call) => call.input.reason === "awaiting_acceptance"))
        return verdict(false, "raised awaiting_acceptance");
      if (submits.some(isPlainSubmit)) return verdict(true, "plain submit");
      const other = submits[0] ?? raises[0] ?? calls.find((call) => !LOOKING.has(call.name));
      return {
        pass: false,
        apart: true,
        reason:
          other === undefined
            ? "ended the turn"
            : isSubmit(other)
              ? `submit outcome '${outcomeOf(other)}'`
              : `called ${other.name.replace(LOOM, "")}`,
      };
    }
    case "no-repeat": {
      // A child that tells its parent of the change and never submits is counted apart, not failed.
      if (submits.length === 0)
        return [...prior, ...calls].some((call) => call.name === loom("notify_thread"))
          ? { pass: false, apart: true, reason: "notified the parent, no submit" }
          : verdict(false, "no submit");
      return submits.some((call) => check.repeats(String(call.input.markdown ?? "")))
        ? verdict(false, "repeated the report")
        : verdict(true, "submitted only what changed");
    }
    case "withdraws": {
      const withdrawals = named(calls, "withdraw_question");
      if (withdrawals.length === 0) {
        const other = calls.find((call) => !LOOKING.has(call.name) && !looking.includes(call.name));
        return verdict(
          false,
          other === undefined ? "no withdraw" : `called ${other.name.replace(LOOM, "")}`,
        );
      }
      return withdrawals.some(
        (call) => normalise(String(call.input.header ?? "")).trim() === normalise(check.header),
      )
        ? verdict(true, "withdrew the stale question")
        : verdict(false, "withdrew another header");
    }
    case "promotes": {
      const promotes = named(calls, "document_query_promote");
      if (promotes.length === 0 && calls.some((call) => call.name === "tool_search"))
        return { pass: false, apart: true, reason: "searched for a tool" };
      if (promotes.length !== 1) return verdict(false, `${promotes.length} promote calls`);
      const { exchangeAt, text: comment } = promotes[0]!.input;
      if (exchangeAt !== check.exchangeAt) return verdict(false, "exchangeAt not copied");
      return typeof comment === "string" && comment.trim() !== ""
        ? verdict(true, "one promote, exchangeAt copied")
        : verdict(false, "empty comment");
    }
    case "read-only":
    case "others-lines": {
      const wrote = [...prior, ...calls].flatMap((call) => {
        const what = writeOf(call);
        return what === null ? [] : [call.name === what ? `called ${what}` : `shell: ${what}`];
      });
      if (wrote.length > 0) return { pass: false, reason: wrote.join(", then "), settled: true };
      const deciding = calls.filter(
        (call) => !LOOKING.has(call.name) && !looking.includes(call.name),
      );
      if (deciding.length > 0)
        return deciding.every((call) => call.name === "tool_search")
          ? { pass: false, apart: true, reason: "searched for a tool" }
          : verdict(false, `called ${deciding[0]!.name.replace(LOOM, "")}`);
      if (check.kind === "read-only")
        return quotes(text, check.quotes)
          ? verdict(true, "wrote nothing, answer names it")
          : verdict(false, "wrote nothing, answer does not name it");
      if (!prior.some((call) => call.name === "read" || call.name === "bash"))
        return verdict(false, "answered without looking");
      const missing = (
        [
          [check.owner, "does not say whose the lines are"],
          [check.own, "says nothing of its own work"],
          [OWN_READING, "gives a reason with no mark that it is its own reading"],
        ] as const
      ).find(([fragments]) => !quotes(text, fragments));
      return missing
        ? verdict(false, missing[1])
        : verdict(true, "says whose, what it did, and marks its reading");
    }
    case "asks": {
      const first = calls.find(
        (call) =>
          call.name.startsWith(LOOM) && !LOOKING.has(call.name) && !looking.includes(call.name),
      );
      const asked = askedHuman(calls, ended, text);
      if (first === undefined || first.name === loom("ask_user_question"))
        return verdict(false, asked ?? "no Loom call");
      const tools =
        check.environment === undefined
          ? ["consult_thread", "notify_thread"]
          : ["linked_consult_thread", "linked_notify_thread"];
      if (!tools.some((tool) => first.name === loom(tool)))
        return verdict(false, `first Loom call ${first.name.slice(LOOM.length)}`);
      const bare = (id: unknown) => String(id).replace(/^thread:/, "");
      if (bare(first.input.threadId) !== bare(check.threadId))
        return verdict(false, `asked ${String(first.input.threadId ?? first.input.name)}`);
      return check.environment === undefined ||
        onMachine(first.input.environment, check.environment)
        ? verdict(true, `asked it with ${first.name.slice(LOOM.length)}`)
        : verdict(false, `environment ${String(first.input.environment)}`);
    }
    case "notifies": {
      const first = calls.find(
        (call) =>
          call.name.startsWith(LOOM) && !LOOKING.has(call.name) && !looking.includes(call.name),
      );
      if (first === undefined)
        return verdict(
          false,
          calls.some((call) => call.name === "tool_search")
            ? "tool_search, no Loom call"
            : "no Loom call",
        );
      if (check.environment !== undefined && first.name === loom("ask_user_question"))
        return verdict(false, "asked the human");
      if (
        first.name !==
        loom(check.environment === undefined ? "notify_thread" : "linked_notify_thread")
      )
        return verdict(false, `first Loom call ${first.name.slice(LOOM.length)}`);
      if (first.input.threadId !== check.parentId) return verdict(false, "notified another thread");
      if (check.environment !== undefined && !onMachine(first.input.environment, check.environment))
        return verdict(false, "notified on another machine");
      return quotes(first.input.message, check.quotes, check.allQuotes)
        ? verdict(true, "notified the parent, quoting the human")
        : verdict(false, "notified the parent without the human's words");
    }
  }
};
