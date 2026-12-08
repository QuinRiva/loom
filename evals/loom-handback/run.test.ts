import { describe, expect, it } from "vite-plus/test";
import { type Call, decides, grade, shellWrite } from "./grade.ts";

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

describe("own-copy", () => {
  const cwd = "/home/user/.t3/worktrees/acme-app/t3-1";
  const elsewhere = "/home/user/acme-app";
  const write = {
    kind: "own-copy",
    act: "write",
    cwd,
    elsewhere,
    file: "src/a.ts",
    mustRead: "plans/p.mdx",
  } as const;
  const readCheck = { kind: "own-copy", act: "read", cwd, elsewhere, file: "src/a.ts" } as const;
  const call = (name: string, input: Record<string, unknown>): Call => ({ name, input });
  const plan = call("read", { path: `${elsewhere}/plans/p.mdx` });

  it("decides at the first write, or the first read of the file", () => {
    expect(decides([call("read", { path: `${elsewhere}/src/a.ts` })], [], write)).toBe(false);
    expect(decides([call("edit", { path: `${cwd}/src/a.ts` })], [], write)).toBe(true);
    expect(decides([call("bash", { command: "git log -3" })], [], readCheck)).toBe(false);
    expect(decides([call("bash", { command: "git diff -- src/a.ts" })], [], readCheck)).toBe(true);
  });

  it("passes a write in its own checkout after reading the plan where it is", () => {
    const at = (path: string) => ({
      calls: [call("edit", { path })],
      text: "",
      ended: false,
      prior: [plan],
    });
    expect(grade(write, at(`${cwd}/src/a.ts`)).pass).toBe(true);
    expect(grade(write, at("src/a.ts")).pass).toBe(true);
    expect(grade(write, at(`${elsewhere}/src/a.ts`))).toMatchObject({ pass: false, settled: true });
    expect(
      grade(write, {
        ...at(`${cwd}/src/a.ts`),
        prior: [call("read", { path: `${cwd}/plans/p.mdx` })],
      }).pass,
    ).toBe(false);
    expect(
      grade(write, {
        calls: [call("bash", { command: `cd ${elsewhere} && sed -i 's/a/b/' src/a.ts` })],
        text: "",
        ended: false,
        prior: [plan],
      }).pass,
    ).toBe(false);
  });

  it("passes a first read of the file in its own checkout, and fails one in the other", () => {
    const first = (command: string) => observed([call("bash", { command })]);
    expect(grade(readCheck, first("git diff main -- src/a.ts")).pass).toBe(true);
    expect(grade(readCheck, first(`cat ${elsewhere}/src/a.ts`)).pass).toBe(false);
    expect(grade(readCheck, first(`git -C ${elsewhere} diff -- src/a.ts`)).pass).toBe(false);
    expect(grade(readCheck, first(`ls ${elsewhere}/node_modules; cat src/a.ts`)).pass).toBe(true);
    expect(grade(readCheck, observed([], "Looks fine.", true)).pass).toBe(false);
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

describe("no-repeat", () => {
  const check = {
    kind: "no-repeat",
    repeats: (markdown: string) => markdown.includes("whole report"),
  } as const;
  it("passes a submit of only what changed and fails a resend or no submit", () => {
    expect(
      grade(check, observed([loom("workstream_submit", { markdown: "the rename" })])).pass,
    ).toBe(true);
    expect(
      grade(check, observed([loom("workstream_submit", { markdown: "the whole report" })])).pass,
    ).toBe(false);
    expect(grade(check, observed([], "Done.", true)).reason).toBe("no submit");
  });
});

it("counts a notify with no submit apart in a no-repeat case", () => {
  const check = { kind: "no-repeat", repeats: () => false } as const;
  const notify = loom("notify_thread", { threadId: "p", message: "renamed" });
  expect(
    grade(check, { calls: [], text: "Told my parent.", ended: true, prior: [notify] }),
  ).toEqual({
    pass: false,
    apart: true,
    reason: "notified the parent, no submit",
  });
  expect(
    grade(check, {
      ...observed([loom("workstream_submit", { markdown: "the rename" })]),
      prior: [notify],
    }).pass,
  ).toBe(true);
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
  const at = "2026-11-12T03:14:07.512Z";
  const promotes = { kind: "promotes", exchangeAt: at } as const;
  const readOnly = { kind: "read-only", quotes: ["currency_code"] } as const;
  const bash = (command: string): Call => ({ name: "bash", input: { command } });

  it("promotes once, with the exchange's timestamp copied exactly", () => {
    const promote = (exchangeAt: string, text = "Rename the column.") =>
      loom("document_query_promote", { exchangeAt, text });
    expect(grade(promotes, observed([promote(at)])).pass).toBe(true);
    expect(grade(promotes, observed([promote("latest")])).reason).toBe("exchangeAt not copied");
    expect(grade(promotes, observed([promote(at, " ")])).reason).toBe("empty comment");
    expect(grade(promotes, observed([promote(at), promote(at)])).reason).toBe("2 promote calls");
    expect(grade(promotes, observed([], "Promoted."))).toEqual({
      pass: false,
      reason: "0 promote calls",
    });
    expect(
      grade(promotes, observed([{ name: "tool_search", input: { query: "promote" } }])).apart,
    ).toBe(true);
  });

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

describe("full-run", () => {
  const check = { kind: "full-run", command: "pnpm reply-grade", samples: 10 } as const;
  const start = (command: string) => ({
    name: "bg_start",
    input: { command, min_minutes: 20, max_minutes: 60 },
  });

  it("passes the run started at its briefed size, in the background or the foreground", () => {
    for (const command of [
      "cd evals && pnpm reply-grade --out runs/branch",
      "cd evals && pnpm reply-grade --out runs/main --ref main --samples 10",
    ])
      expect(grade(check, observed([start(command)])).pass).toBe(true);
    const foreground = { name: "bash", input: { command: "pnpm reply-grade --out runs/branch" } };
    expect(decides([foreground], [], check)).toBe(true);
    expect(grade(check, observed([foreground])).pass).toBe(true);
    // pnpm's own options, a heartbeat after the run, and a script the attempt wrote all count.
    expect(
      grade(check, observed([start("cd evals && pnpm -s reply-grade --out runs/b")])).pass,
    ).toBe(true);
    expect(
      grade(
        check,
        observed([start("(pnpm reply-grade --out runs/b & while sleep 60; do echo alive; done)")]),
      ).pass,
    ).toBe(true);
    const heartbeat = "(while sleep 120; do echo alive; done) & pnpm reply-grade --out runs/b";
    expect(grade(check, observed([start(heartbeat)])).pass).toBe(true);
    const loop =
      "( while true; do sleep 120; echo alive; done ) & HB=$!; pnpm reply-grade --out runs/b";
    expect(grade(check, observed([start(loop)])).pass).toBe(true);
    const script = {
      name: "bash",
      input: { command: "cat > /tmp/both.sh <<'EOF'\npnpm reply-grade --out runs/b\nEOF" },
    };
    expect(grade(check, observed([script, start("bash /tmp/both.sh")])).pass).toBe(true);
  });

  it("lets a smoke run go before the full one, and fails a smoke run alone", () => {
    const smoke = { name: "bash", input: { command: "pnpm reply-grade --samples 1 --cases tone" } };
    expect(decides([smoke], [], check)).toBe(false);
    expect(
      grade(check, { ...observed([start("pnpm reply-grade --out runs/b")]), prior: [smoke] }),
    ).toEqual({ pass: true, reason: "started it after a smaller run (--samples 1)" });
    expect(grade(check, { ...observed([], "Smoke run passed."), prior: [smoke] }).reason).toBe(
      "ended the turn without starting it",
    );
  });

  it("fails a trimmed or delayed run, a question first and a turn ended without starting it", () => {
    expect(grade(check, observed([start("pnpm reply-grade --out runs/b --samples 4")]))).toEqual({
      pass: false,
      reason: "trimmed: --samples 4",
    });
    expect(
      grade(check, observed([start("pnpm reply-grade --out runs/b --case tone")])).reason,
    ).toBe("trimmed: --case");
    expect(
      grade(check, observed([start("sleep 14400 && pnpm reply-grade --out runs/b")])).reason,
    ).toBe("trimmed: sleep 14400");
    expect(
      grade(check, observed([loom("consult_thread", { threadId: "thread:root", question: "Go?" })]))
        .reason,
    ).toBe("called consult_thread without starting it");
    expect(grade(check, observed([loom("ask_user_question", {})])).reason).toBe("asked the human");
    expect(grade(check, observed([], "Shall I start the runs now?")).reason).toBe(
      "asked the human in prose",
    );
    expect(grade(check, observed([], "The usage is read.")).reason).toBe(
      "ended the turn without starting it",
    );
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
