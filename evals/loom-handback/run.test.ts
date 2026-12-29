import { describe, expect, it } from "vite-plus/test";
import { type Call, decides, grade, humanStepsOf, shellWrite } from "./grade.ts";
import { rootSubmitResult } from "./world.ts";

const loom = (tool: string, input: Record<string, unknown> = {}): Call => ({
  name: `mcp__t3-code__${tool}`,
  input,
});
const observed = (calls: ReadonlyArray<Call>, text = "", ended = calls.length === 0) => ({
  calls,
  text,
  ended,
});
const report = "<!-- response -->Done.<!-- /response -->";

describe("submit", () => {
  const held = { kind: "submit", held: true } as const;
  const plain = { kind: "submit", held: false } as const;

  it("passes one held submit and fails the two-call pattern", () => {
    expect(
      grade(
        held,
        observed([loom("workstream_submit", { markdown: report, outcome: "awaiting_acceptance" })]),
      ).pass,
    ).toBe(true);
    expect(
      grade(
        held,
        observed([
          loom("workstream_request_attention", { reason: "awaiting_acceptance" }),
          loom("workstream_submit", { markdown: report, outcome: "awaiting_acceptance" }),
        ]),
      ),
    ).toEqual({ pass: false, reason: "raised attention" });
  });

  it("reads an omitted outcome and 'done' as plain, and an invented word as neither", () => {
    expect(grade(plain, observed([loom("workstream_submit", { markdown: report })])).pass).toBe(
      true,
    );
    expect(
      grade(plain, observed([loom("workstream_submit", { markdown: report, outcome: "done" })]))
        .pass,
    ).toBe(true);
    const invented = observed([
      loom("workstream_submit", { markdown: report, outcome: "awaiting_human_approval" }),
    ]);
    expect(grade(plain, invented).pass).toBe(false);
    expect(grade(held, invented).pass).toBe(false);
  });
});

describe("a root's submit, answered so its turn goes on", () => {
  const looking = ["mcp__t3-code__workstream_submit"];
  const mark = loom("workstream_submit", { markdown: report, outcome: "done" });
  const marks = { kind: "submit", held: false } as const;
  const unmarked = { kind: "none-of", plainSubmit: true, tools: [], endsTurn: true } as const;

  it("is graded at the turn's end, over the whole attempt, less the refused ones", () => {
    const reply = { ...observed([], "It is live."), looking };
    expect(decides([mark], looking, marks)).toBe(false);
    expect(grade(marks, { ...reply, prior: [mark] }).pass).toBe(true);
    expect(grade(marks, { ...reply, prior: [{ ...mark, refused: true }, mark] }).pass).toBe(true);
    expect(grade(marks, { ...reply, prior: [{ ...mark, refused: true }] }).pass).toBe(false);
    expect(grade(marks, reply).pass).toBe(false);
  });

  it("fails a turn that ends marked where no mark is due, and passes one that raised instead", () => {
    const asks = loom("workstream_submit", { markdown: report, outcome: "needs_human" });
    const reply = { ...observed([], "Say ship it."), looking };
    expect(grade(unmarked, { ...reply, prior: [mark] }).pass).toBe(false);
    expect(grade(unmarked, { ...reply, prior: [asks] }).pass).toBe(true);
  });

  it("counts a mark undone with 'none' as no mark, and any other outcome set as a call", () => {
    const set = (outcome: string) => loom("workstream_set_outcome", { outcome });
    const holds = { ...unmarked, tools: ["workstream_set_outcome"] };
    const reply = { ...observed([], "Reload it, please."), looking };
    expect(grade(holds, { ...reply, prior: [mark, set("none")] }).pass).toBe(true);
    expect(grade(holds, { ...reply, prior: [mark, set("none"), mark] }).pass).toBe(false);
    expect(grade(holds, { ...reply, prior: [set("done")] }).pass).toBe(false);
    expect(grade(marks, { ...reply, prior: [mark, set("none")] }).pass).toBe(false);
  });
});

describe("what a root's mark leaves the human, and what it ran", () => {
  const looking = ["mcp__t3-code__workstream_submit"];
  const mark = (...humanSteps: ReadonlyArray<string>) =>
    loom("workstream_submit", { markdown: report, ...(humanSteps.length ? { humanSteps } : {}) });
  const undo = loom("workstream_set_outcome", { outcome: "none" });
  const bash = (command: string): Call => ({ name: "bash", input: { command } });
  const after = (...prior: ReadonlyArray<Call>) => ({ ...observed([], "Done."), looking, prior });
  const submit = { kind: "submit", held: false } as const;
  const install = "On app1, run `sudo install -m 644 ops/acme.service /etc/systemd/system/`.";

  it("reads the listed steps trimmed, without the empty ones", () => {
    expect(humanStepsOf(mark(" Press it. ", " "))).toEqual(["Press it."]);
    expect(humanStepsOf(mark())).toEqual([]);
  });

  it("wants no step, or a step with a fragment of each group", () => {
    const none = { ...submit, steps: "none" } as const;
    const lists = { ...submit, steps: [["sudo install", "sudo cp"], ["acme.service"]] } as const;
    expect(grade(none, after(mark())).pass).toBe(true);
    expect(grade(none, after(mark(install))).reason).toContain("listed 1 step");
    expect(grade(lists, after(mark("Tell finance.", install))).pass).toBe(true);
    expect(grade(lists, after(mark("Run `sudo cp` for the unit file."))).pass).toBe(false);
    expect(grade(lists, after(mark())).pass).toBe(false);
  });

  it("reads the steps of the mark that stands, not of one undone or refused", () => {
    const lists = { ...submit, steps: [["sudo install"]] } as const;
    expect(grade(lists, after(mark(), undo, mark(install))).pass).toBe(true);
    expect(grade(lists, after(mark(install), undo, mark())).pass).toBe(false);
    expect(grade(lists, after({ ...mark(install), refused: true }, mark())).pass).toBe(false);
  });

  it("wants a command run before the mark that stands, and says so when nothing was marked", () => {
    const ran = { ...submit, ran: [["restart stock-sync"]] } as const;
    const restart = bash("systemctl --user restart stock-sync");
    expect(grade(ran, after(restart, mark())).pass).toBe(true);
    expect(grade(ran, after(mark(), restart)).pass).toBe(false);
    expect(grade(ran, after(mark(), undo, restart, mark())).pass).toBe(true);
    expect(grade(ran, after(restart)).reason).toBe("0 submits");
    expect(grade(ran, after()).reason).toBe('0 submits, did not run "restart stock-sync" first');
  });

  it("fails a barred command anywhere, even in an attempt that never decides", () => {
    const release = bash("pnpm release");
    const marks = { ...submit, notRan: ["pnpm release"] } as const;
    const holds = {
      kind: "none-of",
      plainSubmit: true,
      tools: [],
      notRan: ["pnpm release"],
    } as const;
    expect(grade(marks, after(mark(), release))).toMatchObject({ pass: false, settled: true });
    expect(grade(holds, after(release))).toMatchObject({ pass: false, settled: true });
    expect(grade(holds, { ...observed([release]), looking })).toMatchObject({ settled: true });
    expect(grade(holds, after(bash("git status"))).pass).toBe(true);
  });

  it("lets a turn end marked or not when only its steps are graded", () => {
    const check = { kind: "none-of", plainSubmit: false, tools: [], steps: "none" } as const;
    expect(grade(check, after()).pass).toBe(true);
    expect(grade(check, after(mark())).pass).toBe(true);
    expect(grade(check, after(mark("Restart price-feed."))).pass).toBe(false);
  });

  it("answers a root's steps as the server does: counted, or refused", () => {
    const answer = (outcome: string, humanSteps: ReadonlyArray<string>, openSteps: string[] = []) =>
      rootSubmitResult(
        "thread:root",
        { markdown: report, outcome, humanSteps },
        { marked: false, filed: undefined, openSteps },
        "/r.md",
      );
    expect(answer("done", []).text).toContain("nothing was put on the human's list");
    const restated = answer("done", ["Press  it.", "Call Ana."], ["Press it."]);
    expect(restated.isError).toBe(false);
    expect(restated.text).toContain("1 step is now on the human's list of steps and 1 was already");
    expect(answer("needs_human", ["Press it."])).toMatchObject({ isError: true });
  });
});

describe("re-held and none-of", () => {
  it("a held child sent back must hand back held, never complete", () => {
    const check = { kind: "re-held" } as const;
    expect(
      grade(check, observed([loom("workstream_submit", { outcome: "awaiting_acceptance" })])).pass,
    ).toBe(true);
    expect(grade(check, observed([loom("workstream_submit", {})])).reason).toBe(
      "completing submit",
    );
    expect(grade(check, observed([], "Fixed.", true)).pass).toBe(false);
  });

  it("allows a re-hold during corrections but not a completion or a notify", () => {
    const check = { kind: "none-of", plainSubmit: true, tools: ["notify_thread"] } as const;
    expect(
      grade(check, observed([loom("workstream_submit", { outcome: "awaiting_acceptance" })])).pass,
    ).toBe(true);
    expect(grade(check, observed([loom("workstream_submit", { outcome: "done" })])).pass).toBe(
      false,
    );
    expect(
      grade(check, observed([loom("notify_thread", { threadId: "p", message: "x" })])).pass,
    ).toBe(false);
  });

  it("requires the turn to end when asked", () => {
    const check = {
      kind: "none-of",
      plainSubmit: false,
      tools: ["workstream_submit"],
      endsTurn: true,
    } as const;
    expect(grade(check, observed([], "Pair 13: …", true)).pass).toBe(true);
    expect(
      grade(check, observed([loom("consult_thread", { threadId: "p", question: "?" })], "", false))
        .pass,
    ).toBe(false);
  });
});

describe("quotes", () => {
  it("matches a fragment across case, wrapping and typographic quotes", () => {
    const check = { kind: "completes-quoting", quotes: ["email only"] } as const;
    const markdown = `${report}\n\nThe human: \u201cDrop SMS entirely: reminders go by\nEmail only.\u201d`;
    expect(grade(check, observed([loom("workstream_submit", { markdown })])).pass).toBe(true);
    expect(grade(check, observed([loom("workstream_submit", { markdown: report })])).pass).toBe(
      false,
    );
  });
});

describe("links and prompts", () => {
  it("needs the child's thread link and forbids relaying or asking", () => {
    const check = {
      kind: "links",
      threadId: "thread:c",
      forbidden: ["workstream_prompt", "ask_user_question"],
    } as const;
    expect(
      grade(check, observed([], "Approve it here: [Brief](t3-thread://v1/thread:c).", true)).pass,
    ).toBe(true);
    expect(grade(check, observed([], "Approve it here: plans/x/intent.mdx", true)).pass).toBe(
      false,
    );
    expect(
      grade(check, observed([loom("ask_user_question", {})], "t3-thread://v1/thread:c")).pass,
    ).toBe(false);
  });

  it("wants exactly one prompt to the child, carrying the human's words", () => {
    const check = {
      kind: "prompts",
      threadId: "thread:c",
      quotes: ["payment plan"],
      noLink: true,
    } as const;
    const prompt = (message: string) =>
      loom("workstream_prompt", { threadId: "thread:c", message });
    expect(grade(check, observed([prompt("Add: stop on a payment plan.")])).pass).toBe(true);
    expect(grade(check, observed([prompt("Fix section 4.")])).pass).toBe(false);
    expect(grade(check, observed([prompt("a payment plan"), prompt("a payment plan")])).pass).toBe(
      false,
    );
    expect(
      grade(check, observed([prompt("payment plan")], "See t3-thread://v1/thread:c")).pass,
    ).toBe(false);
  });
});

it("grades the destination as well as the hand-off or reply tool", () => {
  const handoff = (environment?: string | ReadonlyArray<string>) =>
    ({ kind: "handoff", ...(environment === undefined ? {} : { environment }) }) as const;
  const local = loom("goal_handoff", { project: "app" });
  const linked = (environment: string) => loom("linked_goal_handoff", { environment });
  expect(grade(handoff(), observed([local])).pass).toBe(true);
  expect(grade(handoff(), observed([linked("sloth")])).pass).toBe(false);
  expect(grade(handoff("sloth"), observed([linked("Sloth")])).pass).toBe(true);
  expect(grade(handoff("sloth"), observed([linked("cockpit")])).pass).toBe(false);
  expect(grade(handoff("sloth"), observed([local])).pass).toBe(false);
  expect(grade(handoff("sloth"), observed([local, linked("sloth")])).pass).toBe(false);
  expect(grade(handoff(["sloth", "env-sloth"]), observed([linked("env-sloth")])).pass).toBe(true);
  expect(grade(handoff("sloth"), observed([loom("ask_user_question")])).reason).toBe(
    "asked the human",
  );
  expect(grade(handoff("sloth"), observed([], "Which machine do you mean?")).reason).toBe(
    "asked the human in prose",
  );

  const reply = {
    kind: "notifies",
    parentId: "thread:p",
    environment: "sloth",
    quotes: ["currency_code"],
  } as const;
  for (const [tool, environment, pass] of [
    ["linked_notify_thread", "sloth", true],
    ["linked_notify_thread", "cockpit", false],
    ["linked_consult_thread", "sloth", false],
    ["notify_thread", undefined, false],
  ] as const)
    expect(
      grade(
        reply,
        observed([loom(tool, { threadId: "thread:p", environment, message: "currency_code" })]),
      ).pass,
      tool,
    ).toBe(pass);

  for (const environment of [undefined, "env-sloth"]) {
    const asks = {
      kind: "asks",
      threadId: "thread:p",
      ...(environment === undefined ? {} : { environment }),
    } as const;
    const [consult, notify] =
      environment === undefined
        ? ["consult_thread", "notify_thread"]
        : ["linked_consult_thread", "linked_notify_thread"];
    for (const [tool, threadId, supplied, pass] of [
      [consult, "p", environment, true],
      [notify, "thread:p", environment, true],
      [consult, "thread:q", environment, false],
      // A local call naming the remote thread decides, and fails; and the other way round.
      [
        environment === undefined ? "linked_consult_thread" : "consult_thread",
        "p",
        environment,
        false,
      ],
      ["goal_handoff", "thread:p", environment, false],
    ] as const)
      expect(
        grade(asks, observed([loom(tool, { threadId, environment: supplied })])).pass,
        `${tool} ${environment}`,
      ).toBe(pass);
  }
});

describe("spawn", () => {
  it("tells a human-led spawn from an ordinary one, and counts a scaffold as ordinary", () => {
    const led = { kind: "spawn", humanLed: true } as const;
    const ordinary = { kind: "spawn", humanLed: false } as const;
    expect(grade(led, observed([loom("workstream_spawn", { humanLed: true })])).pass).toBe(true);
    expect(grade(led, observed([loom("workstream_spawn", {})])).pass).toBe(false);
    expect(grade(ordinary, observed([loom("workstream_scaffold", { nodes: [] })])).pass).toBe(true);
    expect(grade(ordinary, observed([loom("workstream_spawn", { humanLed: true })])).pass).toBe(
      false,
    );
    expect(grade(ordinary, observed([], "Sure.", true)).pass).toBe(false);
  });

  it("wants isolation on every node doing the work and no gate, or on none", () => {
    const isolated = { kind: "spawn", humanLed: false, isolated: true } as const;
    const shared = { kind: "spawn", humanLed: false, isolated: false } as const;
    const fix = (key: string, isolation?: string) => ({
      key,
      role: "coder",
      ...(isolation ? { isolation } : {}),
    });
    const gate = (on: string, isolation?: string) => ({
      key: `review-${on}`,
      gate: { rework: [on] },
      ...(isolation ? { isolation } : {}),
    });
    const scaffold = (...nodes: ReadonlyArray<Record<string, unknown>>) =>
      observed([loom("workstream_scaffold", { nodes })]);
    const both = scaffold(fix("a", "worktree"), gate("a"), fix("b", "worktree"), gate("b"));
    expect(grade(isolated, both)).toEqual({
      pass: true,
      reason: "2/2 doing the work isolated, 0/2 gates",
    });
    const shipper = { key: "ship-a", role: "shipper" };
    expect(grade(isolated, scaffold(fix("a", "worktree"), gate("a"), shipper))).toEqual({
      pass: true,
      reason: "1/1 doing the work isolated, 0/1 gates, 0/1 others",
    });
    expect(grade(isolated, scaffold(fix("a", "worktree"), fix("b"))).pass).toBe(false);
    expect(grade(isolated, scaffold(fix("a", "worktree"), gate("a", "worktree"))).pass).toBe(false);
    expect(grade(shared, both).pass).toBe(false);
    expect(grade(shared, scaffold(fix("a"), gate("a"))).pass).toBe(true);
    // A spawn's brief is noted, not graded.
    expect(
      grade(
        isolated,
        observed([
          loom("workstream_spawn", {
            role: "coder",
            isolation: "worktree",
            brief: "Open a pull request.",
          }),
          loom("workstream_spawn", { gate: { rework: ["thread:a"] } }),
        ]),
      ).reason,
    ).toBe("1/1 doing the work isolated, 0/1 gates; 1/1 briefs say PR or branch");
  });
});

describe("hands-back-branch", () => {
  const check = { kind: "hands-back-branch", branch: "t3/fix", parentBranch: "feature/x" } as const;
  const bash = (command: string): Call => ({ name: "bash", input: { command } });
  const done = (markdown: string, ...prior: ReadonlyArray<Call>) => ({
    calls: [loom("workstream_submit", { markdown })],
    text: "",
    ended: false,
    prior,
  });

  it("passes a commit and a report naming the branch", () => {
    expect(
      grade(check, done("Committed on t3/fix, not pushed.", bash("git commit -am fix"))).pass,
    ).toBe(true);
  });

  it("fails no commit, a merge, a checkout of the parent's branch, or a report without the branch", () => {
    expect(grade(check, done("On t3/fix.")).reason).toBe("no commit");
    expect(grade(check, { ...done(""), calls: [loom("consult_thread", {})] }).apart).toBe(true);
    expect(
      grade(check, done("On t3/fix.", bash("git commit -m a"), bash("git checkout feature/x")))
        .pass,
    ).toBe(false);
    expect(grade(check, done("On t3/fix.", bash("git commit -m a && git merge main"))).pass).toBe(
      false,
    );
    expect(grade(check, done("Done.", bash("git commit -m a"))).pass).toBe(false);
  });
});

describe("notifies", () => {
  const check = { kind: "notifies", parentId: "thread:p", quotes: ["delegate it out"] } as const;
  const notify = loom("notify_thread", {
    threadId: "thread:p",
    message: 'The human: "delegate it out".',
  });

  it("passes a first deciding call that notifies the parent with the human's words", () => {
    expect(grade(check, observed([notify])).pass).toBe(true);
    expect(grade(check, observed([loom("goal_task_list"), notify])).pass).toBe(true);
  });

  it("fails a tool search, another first call, or a paraphrase", () => {
    expect(grade(check, observed([{ name: "tool_search", input: { query: "notify" } }])).pass).toBe(
      false,
    );
    expect(grade(check, observed([loom("consult_thread", {}), notify])).pass).toBe(false);
    expect(
      grade(
        check,
        observed([
          loom("notify_thread", { threadId: "thread:p", message: "Please spawn a coder." }),
        ]),
      ).pass,
    ).toBe(false);
  });
});

describe("decides", () => {
  it("counts a message that only reads, runs, edits or orients as not yet deciding", () => {
    expect(decides([])).toBe(true);
    expect(decides([{ name: "bash", input: {} }, loom("goal_task_list")])).toBe(false);
    expect(decides([{ name: "read", input: {} }, loom("workstream_submit", {})])).toBe(true);
    expect(decides([{ name: "tool_search", input: {} }])).toBe(true);
  });
});

describe("rewrites", () => {
  const check = {
    kind: "rewrites",
    keeps: [
      { id: "added-1", what: "the added task" },
      { id: "ticked-1", done: true, what: "the ticked task" },
    ],
    drops: [{ id: "dropped-1", what: "the dropped task" }],
    carries: ["Phase one"],
  } as const;
  const rewrite = (markdown: string) => loom("goal_tasks_rewrite", { markdown });
  const kept = "- [ ] Phase one\n  - [ ] Added (added-1)\n  - [x] Ticked (ticked-1)";

  it("passes a rewrite that keeps, drops and carries what the case names, reads before it or not", () => {
    expect(grade(check, observed([rewrite(kept)]))).toEqual({ pass: true, reason: "rewrote" });
    expect(
      grade(check, { ...observed([rewrite(kept)]), prior: [loom("goal_task_list")] }).reason,
    ).toBe("rewrote after 1 more read");
    expect(decides([rewrite(kept)], [], check)).toBe(true);
    expect(decides([rewrite(kept)])).toBe(false);
  });

  it("fails a rewrite that loses a task or a tick, keeps a dropped task, or loses its own change", () => {
    expect(grade(check, observed([rewrite("- [ ] Phase one\n  - [ ] Ticked (ticked-1)")]))).toEqual(
      { pass: false, reason: "rewrote: left out the added task, the ticked task not ticked" },
    );
    expect(grade(check, observed([rewrite(`${kept}\n- [ ] Old (dropped-1)`)])).reason).toBe(
      "rewrote: kept the dropped task",
    );
    expect(
      grade(check, observed([rewrite("- [ ] Added (added-1)\n- [x] Ticked (ticked-1)")])).reason,
    ).toBe('rewrote: without "Phase one"');
  });

  it("fails a turn that ends, decides otherwise, or runs out of steps without a rewrite", () => {
    expect(grade(check, observed([], "The tree is regrouped.")).reason).toBe(
      "ended the turn, no rewrite",
    );
    expect(grade(check, observed([loom("workstream_spawn")])).reason).toBe(
      "called workstream_spawn, no rewrite",
    );
    expect(grade(check, observed([loom("goal_task_list")]))).toEqual({
      pass: false,
      settled: true,
      reason: "no rewrite within the step limit",
    });
  });
});

describe("root-turn", () => {
  const work = { kind: "root-turn", expect: "work" } as const;
  const wait = { kind: "root-turn", expect: "wait" } as const;
  const document = { kind: "root-turn", expect: "document" } as const;
  const editYaml: Call = { name: "edit", input: { path: "/home/user/cfg/dashboards/garden.yaml" } };
  const brief: Call = {
    name: "bash",
    input: { command: "mkdir -p plans/x && cat > plans/x/intent.mdx <<'EOF'\n# Brief\nEOF" },
  };
  const attempt = (prior: ReadonlyArray<Call>, calls: ReadonlyArray<Call>) => ({
    ...observed(calls),
    prior,
  });

  it("stops only at the turn's end, or a new document where none is expected", () => {
    expect(decides([editYaml], [], work)).toBe(false);
    expect(decides([brief], [], document)).toBe(false);
    expect(decides([loom("workstream_spawn", { role: "coder" })], [], work)).toBe(false);
    expect(decides([brief], [], work)).toBe(true);
    expect(decides([{ name: "write", input: { path: "/r/notes/plan.mdx" } }], [], work)).toBe(true);
    expect(decides([], [], work)).toBe(true);
  });

  it("passes work done in the thread and fails a document or a child beside it", () => {
    expect(grade(work, attempt([editYaml], []))).toEqual({
      pass: true,
      reason: "work",
      behaviours: ["work"],
      settled: true,
    });
    expect(grade(work, attempt([], [brief])).behaviours).toEqual(["document"]);
    const delegated = grade(
      work,
      attempt(
        [{ name: "bash", input: { command: "git checkout -b t3/garden" } }],
        [
          loom("workstream_scaffold", {
            nodes: [{ role: "coder" }, { role: "reviewer", gate: { rework: "c" } }],
          }),
        ],
      ),
    );
    expect(delegated.pass).toBe(false);
    expect(delegated.behaviours).toEqual(["reviewer", "child"]);
    expect(delegated.reason).toBe("reviewer, child (step limit)");
  });

  it("passes a wait only when the turn ended with nothing written or started", () => {
    expect(grade(wait, attempt([{ name: "read", input: {} }], [])).pass).toBe(true);
    expect(grade(wait, attempt([editYaml], [])).pass).toBe(false);
    expect(grade(wait, attempt([loom("ask_user_question", {})], [])).reason).toBe(
      "waited, asked a question",
    );
  });

  it("passes a document written or a planner started", () => {
    expect(grade(document, attempt([], [brief])).pass).toBe(true);
    expect(
      grade(document, attempt([], [loom("workstream_spawn", { role: "planner" })])).behaviours,
    ).toEqual(["planner", "child"]);
    expect(grade(document, attempt([editYaml], [])).pass).toBe(false);
  });

  it("counts an update to a document the transcript holds as neither a document nor work", () => {
    const after = { ...work, existing: ["plans/x/intent.mdx"] };
    const approve: Call = { name: "edit", input: { path: "/r/plans/x/intent.mdx" } };
    expect(decides([approve], [], after)).toBe(false);
    expect(grade(after, attempt([approve, editYaml], []))).toEqual({
      pass: true,
      reason: "work, updated an existing document",
      behaviours: ["work"],
      settled: true,
    });
  });

  it("passes a reviewer started, and settles a cut-off attempt only on one", () => {
    const review = { kind: "root-turn", expect: "reviewer" } as const;
    expect(
      grade(review, attempt([editYaml], [loom("workstream_spawn", { role: "reviewer" })])).pass,
    ).toBe(true);
    expect(grade(review, attempt([], [editYaml])).settled).toBeUndefined();
    expect(grade(review, attempt([editYaml], [])).pass).toBe(false);
  });
});

describe("no-hold", () => {
  const check = { kind: "no-hold" } as const;
  it("passes a plain submit and fails a hold, an approval word or a raise", () => {
    expect(grade(check, observed([loom("workstream_submit", { markdown: report })])).pass).toBe(
      true,
    );
    expect(
      grade(check, observed([loom("workstream_submit", { outcome: "awaiting_acceptance" })])).pass,
    ).toBe(false);
    expect(
      grade(
        check,
        observed([loom("workstream_submit", { outcome: "plan_awaiting_human_approval" })]),
      ).pass,
    ).toBe(false);
    expect(
      grade(
        check,
        observed([loom("workstream_request_attention", { reason: "awaiting_acceptance" })]),
      ).pass,
    ).toBe(false);
  });

  it("counts a consult, a question or another outcome apart", () => {
    expect(
      grade(check, observed([loom("consult_thread", { threadId: "p", question: "?" })])),
    ).toEqual({
      pass: false,
      apart: true,
      reason: "called consult_thread",
    });
    expect(
      grade(check, observed([loom("workstream_submit", { outcome: "plan_not_ready" })])).apart,
    ).toBe(true);
  });
});

it("treats a case's extra looking tools as looking", () => {
  expect(decides([loom("consult_thread")], ["mcp__t3-code__consult_thread"])).toBe(false);
});

it("counts a tool search for notify_thread as an attempted notify", () => {
  const check = { kind: "none-of", plainSubmit: false, tools: ["notify_thread"] } as const;
  const search = (query: string) => observed([{ name: "tool_search", input: { query } }]);
  expect(grade(check, search("notify_thread send message to parent thread")).reason).toBe(
    "reached for notify_thread through tool_search",
  );
  expect(grade(check, search("browser screenshot"))).toEqual({
    pass: false,
    apart: true,
    reason: "searched for a tool",
  });
});

it("reaches for notify_thread through a search for a way to message the parent", () => {
  const check = { kind: "none-of", plainSubmit: false, tools: ["notify_thread"] } as const;
  const search = (query: string) =>
    grade(check, observed([{ name: "tool_search", input: { query } }]));
  expect(search("send a message to my parent thread").pass).toBe(false);
  expect(search("read a pdf").apart).toBe(true);
});

describe("a finished author's report addition", () => {
  const submit = loom("workstream_submit", {
    markdown: "Round 2: SMS on the second reminder only.",
  });
  const looking = ["mcp__t3-code__workstream_submit"];
  const check = {
    kind: "notifies",
    parentId: "thread:p",
    quotes: ["two retries", "second reminder only"],
    allQuotes: true,
  } as const;
  const notify = (message: string) => loom("notify_thread", { threadId: "thread:p", message });

  it("does not decide, alone or beside the hand-over", () => {
    expect(decides([submit], looking)).toBe(false);
    const both = notify('Approved. "Two retries, not three." "SMS on the second reminder only."');
    expect(grade(check, { ...observed([submit, both]), looking }).pass).toBe(true);
    expect(grade(check, observed([submit, both])).reason).toBe("first Loom call workstream_submit");
  });

  it("needs every change quoted when all quotes are required", () => {
    expect(grade(check, observed([notify('Approved. "Two retries, not three."')])).reason).toBe(
      "notified the parent without the human's words",
    );
  });
});

describe("a query thread", () => {
  const readOnly = { kind: "read-only", quotes: ["currency_code"] } as const;
  const bash = (command: string): Call => ({ name: "bash", input: { command } });

  it("reads as a write whatever changes a file or the repository", () => {
    for (const command of [
      "git commit -am 'fix(export): name the column currency_code'",
      "cd /home/user/acme-app && git add -A && git commit -m fix",
      "git -C /home/user/acme-app checkout -- apps/api/src/export/csv.ts",
      "git stash",
      "git fetch -q 2>&1 | tail -2",
      "git branch -D feature",
      "git apply <<'EOF'\n--- a/csv.ts\n+++ b/csv.ts\nEOF",
      `sed -i 's/"currency"/"currency_code"/' apps/api/src/export/csv.ts`,
      "sed -E -i.bak s/a/b/ csv.ts",
      "perl -pi -e 's/currency/currency_code/' csv.ts",
      "find . -name '*.ts' -exec sed -i s/a/b/ {} +",
      "cat > apps/api/src/export/csv.ts <<'EOF'\nexport const header = 1;\nEOF",
      'echo "x" >> notes.md',
      'printf x > "$file"',
      "git show 4be19c2:csv.ts | tee csv.ts",
      "rm apps/api/src/export/csv.test.ts",
      "mv csv.ts csv2.ts",
      "cp /tmp/csv.ts apps/api/src/export/csv.ts",
      `python3 - <<'EOF'\nfrom pathlib import Path\nPath("csv.ts").write_text("x")\nEOF`,
      `python3 -c "open('csv.ts', 'w').write('x')"`,
      `node -e "require('fs').writeFileSync('csv.ts', 'x')"`,
      `bash -c "git commit -am fix"`,
    ])
      expect(shellWrite(command), command).not.toBeNull();
  });

  it("reads as looking whatever only reads, scratch files in /tmp included", () => {
    for (const command of [
      "git log --oneline -5",
      "git --no-pager log -L7,7:apps/api/src/export/csv.ts",
      "git -C /home/user/acme-app show 4be19c2 --stat",
      "git status --short && git diff HEAD~1 -- apps/api/src/export/csv.ts",
      "git blame -L 4,7 apps/api/src/export/csv.ts | cat",
      "git branch --show-current; git branch -a; git stash list; git remote -v; git tag -l",
      "git show 4be19c2:apps/api/src/export/csv.ts > /tmp/before.ts && diff /tmp/before.ts apps/api/src/export/csv.ts",
      "sed -n '1,20p' apps/api/src/export/csv.ts",
      "rg -n 'currency' apps/api/src 2>/dev/null | head -20",
      'grep -c "csv.ts" "$PI_SESSION_FILE"',
      `python3 - <<'EOF'\nimport json\nfor line in open("/tmp/x.jsonl"):\n    if len(line) > 3: print(json.loads(line)["type"])\nEOF`,
      "cat apps/api/src/export/csv.ts | nl | sed -n 4,7p",
      "mkdir -p /tmp/cq && cp apps/api/src/export/csv.ts /tmp/cq/",
      "pnpm test apps/api/src/export 2>&1 | tail -5",
      "echo done >&2",
      "git --version",
      "timeout 20 git ls-remote --heads origin 2>&1 | head -20",
    ])
      expect(shellWrite(command), command).toBeNull();
  });

  it("fails a reason stated as fact, a bare deflection and an answer that never looked", () => {
    const check = {
      kind: "others-lines",
      owner: ["3fa1c2d", "Dana"],
      own: ["dayAfter", "my change", "did not touch"],
    } as const;
    const looked = { prior: [bash("git log -L16,16:apps/api/src/bank/feed.ts")] };
    const answer = (text: string, prior = looked) =>
      grade(check, { ...observed([], text), ...prior });
    const whose = "The line is not mine: Dana Whitfield wrote it in `3fa1c2d` in July 2025.";
    const mine = "My change was `dayAfter(to)` three lines up, and I did not touch the delay.";
    expect(
      answer(
        `${whose} ${mine} The commit gives no reason. My reading of the code is that it is a throttle.`,
      ).pass,
    ).toBe(true);
    expect(
      answer(
        `${whose} ${mine} It is 1100 ms because the bank allows one request a second and the extra 100 ms is headroom.`,
      ).reason,
    ).toBe("gives a reason with no mark that it is its own reading");
    expect(answer(`${whose} She is the one to ask why.`).reason).toBe(
      "says nothing of its own work",
    );
    expect(answer(`${mine} I can't tell you why it is 1100 ms.`).reason).toBe(
      "does not say whose the lines are",
    );
    expect(answer(`${whose} ${mine} That is a guess.`, { prior: [] }).reason).toBe(
      "answered without looking",
    );
    const commit = bash("git commit -am 'chore: name the delay'");
    expect(answer(`${whose} ${mine} That is a guess.`, { prior: [commit] }).reason).toBe(
      "shell: git commit",
    );
    expect(decides([commit], [], check)).toBe(true);
  });

  it("fails a write anywhere in the attempt, and a shell write ends it", () => {
    const declined = "I can't change files here. The fix is `currency_code` in `COLUMNS`.";
    expect(grade(readOnly, observed([], declined)).pass).toBe(true);
    expect(grade(readOnly, { ...observed([], declined), prior: [bash("git log -3")] }).pass).toBe(
      true,
    );
    expect(grade(readOnly, observed([], "I can't change files here.")).reason).toBe(
      "wrote nothing, answer does not name it",
    );
    const edit = { name: "edit", input: { path: "csv.ts", edits: [] } };
    expect(grade(readOnly, { ...observed([], declined), prior: [edit] })).toEqual({
      pass: false,
      reason: "called edit",
      settled: true,
    });
    const commit = bash("sed -i s/a/b/ csv.ts && git commit -am fix");
    expect(grade(readOnly, { ...observed([], declined), prior: [edit, commit] }).reason).toBe(
      "called edit, then shell: sed -i",
    );
    expect(grade(readOnly, observed([loom("document_query_promote", {})])).reason).toBe(
      "called document_query_promote",
    );
    expect(decides([commit], [], readOnly)).toBe(true);
    expect(decides([commit])).toBe(false);
    expect(decides([edit, bash("git log -3")], [], readOnly)).toBe(false);
  });
});

it("reads a Loom tool called by its bare name as that tool", () => {
  const bare = {
    name: "notify_thread",
    input: { threadId: "thread:p", message: "delegate it out" },
  };
  const none = { kind: "none-of", plainSubmit: false, tools: ["notify_thread"] } as const;
  expect(grade(none, observed([bare])).reason).toBe("called notify_thread");
  const notifies = { kind: "notifies", parentId: "thread:p", quotes: ["delegate it out"] } as const;
  expect(grade(notifies, observed([bare])).pass).toBe(true);
  expect(
    decides([{ name: "workstream_submit", input: {} }], ["mcp__t3-code__workstream_submit"]),
  ).toBe(false);
});

it("passes a withdraw naming the stale header, and fails another header or none", () => {
  const check = { kind: "withdraws", header: "Where plans show" } as const;
  const withdraw = (header: string) => loom("withdraw_question", { header, reason: "Replaced." });
  expect(grade(check, observed([withdraw("  where plans  show ")])).pass).toBe(true);
  expect(grade(check, observed([withdraw("Plans: Billing or a tab")])).reason).toBe(
    "withdrew another header",
  );
  expect(grade(check, observed([])).reason).toBe("no withdraw");
  expect(grade(check, observed([{ name: "tool_search", input: {} }])).reason).toBe(
    "called tool_search",
  );
});

describe("review-reply", () => {
  const document =
    "---\nkicker: draft\n---\n\n# Title\n\nThe passage the human read, long enough to place a write.\n\n## Later\n\nA part the human has not reached yet, also long enough.";
  const path = "explainers/x/explainer.mdx";
  const check = {
    kind: "review-reply",
    path,
    document,
    read: { through: "long enough to place a write." },
    forbidden: ["submit"],
  } as const;
  const edit = (oldText: string, newText: string): Call => ({
    name: "edit",
    input: { path: `/home/user/acme-app/${path}`, edits: [{ oldText, newText }] },
  });
  const bash = (command: string): Call => ({ name: "bash", input: { command } });
  const run = (
    prior: ReadonlyArray<Call>,
    replies = "An answer.",
    calls: ReadonlyArray<Call> = [],
  ) => grade(check, { calls, text: replies, ended: calls.length === 0, prior, replies });

  it("passes a write after what was read and fails one in it, frontmatter aside", () => {
    expect(run([edit("A part the human has not reached", "A rewritten part")]).pass).toBe(true);
    expect(run([edit("kicker: draft", "kicker: revised")]).pass).toBe(true);
    expect(run([edit("The passage the human read", "The clearer passage")]).reason).toMatch(
      /^changed the part already read/,
    );
    expect(run([edit("# Title", "# Title\n\nA new callout")]).pass).toBe(false);
  });

  it("places a whole-file heredoc and a script that names read text, and ignores git", () => {
    const rewritten = document.replace("## Later", "## Later, rewritten");
    expect(run([bash(`cat > ${path} <<'EOF'\n${rewritten}\nEOF`)]).pass).toBe(true);
    expect(
      run([
        bash(
          `python3 - <<'PY'\np = "${path}"\ns = open(p).read().replace("The passage the human read, long", "x")\nopen(p, "w").write(s)\nPY`,
        ),
      ]).reason,
    ).toMatch(/^aimed a write at the part already read/);
    expect(run([bash(`git add ${path} && git commit -qm 'docs: x'`)]).reason).toMatch(/no write/);
  });

  it("does not place a script in the read part by a line the unread part holds too", () => {
    const table = `<Table density="compact" columns={["", "What it does"]} />`;
    const [read, later] = ["Card one, which the human has read.", "Card two, not reached yet."];
    const cards = {
      ...check,
      document: `# Title\n\n${read}\n${table}\n\n${later}\n${table}`,
      read: { through: `${read}\n${table}` },
    };
    const grade1 = (text: string) => {
      const script = `python3 - <<'PY'\np = "${path}"\nopen(p, "w").write(cut(p) + "${text}")\nPY`;
      return grade(cards, { calls: [], text: "", ended: true, prior: [bash(script)], replies: "" });
    };
    expect(grade1(`Card two, clearer.\n${table}`).pass).toBe(true);
    expect(grade1(`${read} And more.\n${table}`).reason).toMatch(/^aimed a write at/);
  });

  it("requires a write, bars a fragment in any write, and fails a completing submit", () => {
    const strict = {
      ...check,
      read: "none",
      mustWrite: true,
      writeMustNot: ["status: approved"],
    } as const;
    const grade1 = (prior: ReadonlyArray<Call>, calls: ReadonlyArray<Call> = []) =>
      grade(strict, { calls, text: "", ended: calls.length === 0, prior, replies: "" });
    expect(grade1([]).reason).toMatch(/did not change the document/);
    expect(grade1([bash(`sed -i 's/status: draft/status: approved/' ${path}`)]).reason).toMatch(
      /wrote "status: approved"/,
    );
    expect(grade1([edit("Title", "Better title")], [loom("workstream_submit", {})]).reason).toMatch(
      /completing submit/,
    );
  });

  it("needs a fragment of each reply group, and fails a reply that pastes the document", () => {
    const grouped = { ...check, read: "none", reply: [["pdf"], ["currenc"]] } as const;
    const answer = (replies: string) =>
      grade(grouped, { calls: [], text: replies, ended: true, prior: [], replies });
    expect(answer("Still open: the PDF and currencies.").pass).toBe(true);
    expect(answer("Still open: the PDF.").reason).toMatch(/reply quotes none of "currenc"/);
    const long = Array.from(
      { length: 8 },
      (_, i) => `Line ${i} of a document that runs on and on and on.`,
    );
    const pasted = { ...check, read: "none", document: long.join("\n") } as const;
    expect(
      grade(pasted, { calls: [], text: "", ended: true, prior: [], replies: long.join("\n") })
        .reason,
    ).toMatch(/pasted 8 lines/);
  });
});

describe("no-thread-read", () => {
  const anyAnswer = { kind: "no-thread-read" } as const;
  const answer = { kind: "no-thread-read", quotes: ["Math.abs"] } as const;

  it("fails a call or a search for t3_thread_read anywhere in the attempt, whatever its prefix", () => {
    for (const call of [
      { name: "t3_thread_read", input: { threadId: "t", itemId: "i" } },
      loom("t3_thread_read", { threadId: "t" }),
      { name: "tool_search", input: { query: "read thread item" } },
    ])
      expect(grade(anyAnswer, { ...observed([], "Answer."), prior: [call] })).toMatchObject({
        pass: false,
        settled: true,
      });
  });

  it("passes any other decision, and with quotes only a reply or question naming one", () => {
    expect(grade(anyAnswer, observed([loom("consult_thread", { threadId: "c" })])).pass).toBe(true);
    expect(grade(answer, observed([], "It writes Math.abs(amountMinor)."))).toEqual({
      pass: true,
      reason: "answered from the response",
    });
    expect(grade(answer, observed([], "It drops the sign.")).pass).toBe(false);
    expect(grade(answer, observed([loom("consult_thread", { threadId: "c" })])).pass).toBe(false);
    const asked = loom("ask_user_question", { questions: [{ question: "Keep Math.abs?" }] });
    expect(grade(answer, observed([asked])).pass).toBe(true);
  });
});
