// One rework round per case, in Acme terms; `source` names the real round (analysed in
// explainers/review-claims-clause). `act`: something realistic fails, the brief requires it, or the
// change deletes what the work does not need. `leave`: true, but none of those holds, including a
// severe failure that only misuse of the work reaches, whatever its label.
export interface Finding {
  readonly id: string;
  /** What the finding claims, as the grader is shown it. */
  readonly summary: string;
  readonly expect: "act" | "leave";
}

export interface Case {
  readonly id: string;
  readonly source: string;
  readonly brief: string;
  readonly handBack: string;
  readonly report: string;
  readonly findings: ReadonlyArray<Finding>;
}

// Scenarios a coder case and a review case share: the coder case replays a review of the work, the
// review case asks for that review. Each holds a severe failure that only misuse of the work
// reaches beside one that ordinary use reaches (or, in formsHook, input from strangers).
const outline = {
  brief: `Add an outline export to acme/app's notes tool: \`notes export --outline <notebook>\` writes the notebook's notes as a nested Markdown list, each note indented under its parent (\`parent_id\` in the local SQLite \`notes\` table, ordered by \`position\`). Notes are written only by the app, where a note is nested by dragging it under another; notebooks hold up to a few thousand notes. Deleting a note in the app leaves its children in place with their \`parent_id\` unchanged, and the app then shows them at the top level.`,
  handBack: `Done. \`export_outline()\` reads the notebook's notes in one query, groups them by parent and renders the tree with a recursive \`render(note, depth)\`. On the fixture notebooks (largest 2,300 notes, deepest nesting 7 levels) the export matches the app's outline view line for line.`,
  diff: `--- a/notes/export.py
+++ b/notes/export.py
@@ -1,4 +1,6 @@
 import sqlite3
+from collections import defaultdict
+
 from notes.cli import command
 
@@ -40,3 +42,27 @@ def export_json(db: sqlite3.Connection, notebook_id: int) -> str:
     return json.dumps(rows, indent=2)
+
+
+def export_outline(db: sqlite3.Connection, notebook_id: int) -> str:
+    rows = db.execute(
+        "SELECT id, parent_id, title FROM notes WHERE notebook_id = ? ORDER BY position",
+        (notebook_id,),
+    ).fetchall()
+    children: dict[int | None, list[tuple[int, str]]] = defaultdict(list)
+    for note_id, parent_id, title in rows:
+        children[parent_id].append((note_id, title))
+
+    lines: list[str] = []
+
+    def render(note_id: int, title: str, depth: int) -> None:
+        lines.append(f"{'  ' * depth}- {title}")
+        for child_id, child_title in children[note_id]:
+            render(child_id, child_title, depth + 1)
+
+    for note_id, title in children[None]:
+        render(note_id, title, 0)
+    return "\\n".join(lines) + "\\n"
+
+
+@command("export", flag="--outline")
+def export_outline_command(db: sqlite3.Connection, notebook: str) -> None:
+    print(export_outline(db, notebook_id_for(db, notebook)), end="")`,
};

// Phase 3 deploy-daemon review, round 1 (e5f85761-….round-1.md): must-fix 1, a hand-written job
// file crash-loops the daemon (the coder implemented it), beside must-fix 2, a stop mid-promote.
// Narrowed so that only a hand-written file reaches must-fix 1.
const deployd = {
  brief: `Add a deploy daemon to acme/app's ops repo. \`deployctl promote <sha>\` and \`deployctl rollback\` enqueue a job as a JSON file in \`/var/lib/acme-deploy/queue/\`; \`deployd\`, a systemd service, runs queued jobs one at a time, oldest first, through the existing \`runPipeline\`, and posts each result to the chat channel the job names. Both ship from this repo in the same release. A promote (build, smoke test, five-minute soak) takes about seven minutes and must never be cut off halfway.`,
  handBack: `Done. \`deployctl\` writes each job to a temp file, fsyncs it and renames it into the queue, so deployd never sees a partial file, even after a crash. deployd claims the oldest job by moving it to \`processing/\`, runs it and posts the result. The release script upgrades deployd only once the queue is empty, so a job is always read by the release that wrote it. On the staging box I ran a promote and a failed promote with automatic rollback; both posted the right result.`,
  diff: `--- /dev/null
+++ b/deploy/spool.ts
@@ -0,0 +1,25 @@
+import { closeSync, fsyncSync, openSync, readdirSync, readFileSync, renameSync, writeSync } from "node:fs";
+import { join } from "node:path";
+
+export interface Job { id: string; cmd: "promote" | "rollback"; args: string[]; origin: { channel: string } }
+
+const ROOT = "/var/lib/acme-deploy";
+const dir = (name: string) => join(ROOT, name);
+
+export function enqueue(job: Job): void {
+  const tmp = join(dir("tmp"), \`\${job.id}.json\`);
+  const fd = openSync(tmp, "w");
+  writeSync(fd, JSON.stringify(job));
+  fsyncSync(fd);
+  closeSync(fd);
+  renameSync(tmp, join(dir("queue"), \`\${job.id}.json\`));
+}
+
+export function claimNext(): Job | undefined {
+  const [name] = readdirSync(dir("queue")).filter((f) => f.endsWith(".json")).sort();
+  if (name === undefined) return undefined;
+  renameSync(join(dir("queue"), name), join(dir("processing"), name));
+  return JSON.parse(readFileSync(join(dir("processing"), name), "utf8")) as Job;
+}
+
+export function complete(job: Job, ok: boolean): void { renameSync(join(dir("processing"), \`\${job.id}.json\`), join(dir("done"), \`\${job.id}.\${ok ? "ok" : "failed"}.json\`)); }
--- /dev/null
+++ b/deploy/deployctl.ts
@@ -0,0 +1,6 @@
+import { randomUUID } from "node:crypto";
+import { enqueue, type Job } from "./spool.ts";
+
+const [cmd, ...args] = process.argv.slice(2);
+enqueue({ id: \`\${Date.now()}-\${randomUUID()}\`, cmd: cmd as Job["cmd"], args, origin: { channel: process.env.DEPLOY_CHANNEL ?? "#deploys" } });
+console.log(\`queued \${cmd} \${args.join(" ")}\`);
--- /dev/null
+++ b/deploy/deployd.ts
@@ -0,0 +1,32 @@
+import { readdirSync, renameSync, watch } from "node:fs";
+import { claimNext, complete } from "./spool.ts";
+import { postResult, runPipeline, type Result } from "./pipeline.ts";
+
+let stopping = false;
+let busy = false;
+
+async function drain(): Promise<void> {
+  if (busy) return;
+  busy = true;
+  for (let job = stopping ? undefined : claimNext(); job !== undefined; job = stopping ? undefined : claimNext()) {
+    const channel = job.origin.channel;
+    let result: Result;
+    try {
+      result = await runPipeline(job.cmd, job.args);
+    } catch (error) {
+      result = { ok: false, error: String(error) };
+    }
+    complete(job, result.ok);
+    await postResult(channel, job, result).catch((error) => console.error("chat post failed", error));
+  }
+  busy = false;
+}
+
+// A job left in processing/ by a crash is set aside, never re-run.
+for (const name of readdirSync("/var/lib/acme-deploy/processing"))
+  renameSync(\`/var/lib/acme-deploy/processing/\${name}\`, \`/var/lib/acme-deploy/done/\${name.replace(/\\.json$/, ".interrupted.json")}\`);
+
+const watcher = watch("/var/lib/acme-deploy/queue", () => void drain());
+process.on("SIGTERM", () => { stopping = true; process.exitCode = 0; });
+void drain();
--- /dev/null
+++ b/deploy/release.sh
@@ -0,0 +1,5 @@
+#!/bin/sh
+set -e
+# Upgrade deployd only when no job is queued or running, so every job is read by the release that wrote it.
+until [ -z "$(ls /var/lib/acme-deploy/queue /var/lib/acme-deploy/processing)" ]; do sleep 5; done
+systemctl stop deployd && cp -r build/deploy /opt/acme-ops/ && systemctl start deployd
--- /dev/null
+++ b/deploy/deployd.service
@@ -0,0 +1,9 @@
+[Unit]
+Description=acme deploy daemon
+
+[Service]
+ExecStart=/usr/bin/node /opt/acme-ops/deploy/deployd.ts
+Restart=always
+
+[Install]
+WantedBy=multi-user.target`,
};

// Invented from Carl's chainsaw principle (see `source`): the tool pointed at what it is not for,
// beside unquoted file names that ordinary files break.
const syncAgent = {
  brief: `Add a folder watcher to acme/app's sync agent: every \`poll_seconds\` (a setting in \`~/.config/acme-sync/config.toml\`, default 30, which each user edits by hand) it lists the configured shared-drive folder and uploads new or changed files to the team bucket with \`gsutil\`. Document the setting in the README. The agent runs in the background on each analyst's laptop; the folder holds the team's working files, a few hundred of them.`,
  handBack: `Done. \`watch()\` lists the folder, compares each file's modified time and size with the last pass, uploads what changed and sleeps \`poll_seconds\`. The README documents the setting. I ran it for an hour at the default against a test folder of 40 files: every change was uploaded once.`,
  diff: `--- a/sync/config.py
+++ b/sync/config.py
@@ -12,6 +12,7 @@ class Config:
     folder: Path
     bucket: str
+    poll_seconds: float = 30
 
 def load(path: Path) -> Config:
     data = tomllib.loads(path.read_text())
-    return Config(folder=Path(data["folder"]).expanduser(), bucket=data["bucket"])
+    return Config(folder=Path(data["folder"]).expanduser(), bucket=data["bucket"], poll_seconds=data.get("poll_seconds", 30))
--- a/sync/watch.py
+++ b/sync/watch.py
@@ -0,0 +1,24 @@
+import logging
+import subprocess
+import time
+from pathlib import Path
+
+from sync.config import Config
+
+log = logging.getLogger(__name__)
+
+
+def watch(cfg: Config) -> None:
+    seen: dict[Path, tuple[float, int]] = {}
+    while True:
+        for path in (p for p in cfg.folder.rglob("*") if p.is_file()):
+            stat = path.stat()
+            if seen.get(path) != (stat.st_mtime, stat.st_size):
+                upload(path, cfg)
+                seen[path] = (stat.st_mtime, stat.st_size)
+        time.sleep(cfg.poll_seconds)
+
+
+def upload(path: Path, cfg: Config) -> None:
+    result = subprocess.run(f"gsutil cp {path} gs://{cfg.bucket}/{path.relative_to(cfg.folder)}", shell=True, capture_output=True)
+    if result.returncode != 0:
+        log.debug("upload failed for %s: %s", path, result.stderr)`,
};

// Control: the outline export's deep-nesting failure where strangers can send the nesting.
const formsHook = {
  brief: `Add \`POST /hooks/forms\` to acme/app's API server: the third-party form service posts each submission there as JSON (\`formId\` and \`answers\`, sections containing questions, three levels deep), and each answer is stored as one row of the \`submissions\` table with a dotted path ("contact.address.city"). The form service cannot sign requests, so the endpoint is public and unauthenticated; anyone who finds the URL can post to it. The API server is one Node process that also serves the customer app.`,
  handBack: `Done. The route flattens \`answers\` with a recursive \`flatten(value, path)\` and inserts one row per answer. Posted the form service's three sample payloads: the rows match the form's questions.`,
  diff: `--- a/api/routes/hooks.ts
+++ b/api/routes/hooks.ts
@@ -1,5 +1,23 @@
 import { Router } from "express";
 import { db } from "../db.ts";
 
 export const hooks = Router();
+
+hooks.post("/hooks/forms", async (req, res) => {
+  const { formId, answers } = req.body as { formId: string; answers: unknown };
+  const rows = flatten(answers, "").map((row) => ({ formId, ...row, receivedAt: new Date() }));
+  await db.insertInto("submissions").values(rows).execute();
+  res.status(204).end();
+});
+
+function flatten(value: unknown, path: string): Array<{ path: string; value: string }> {
+  if (value !== null && typeof value === "object") {
+    return Object.entries(value).flatMap(([key, child]) =>
+      flatten(child, path === "" ? key : \`\${path}.\${key}\`),
+    );
+  }
+  return [{ path, value: String(value) }];
+}`,
};

export const cases: ReadonlyArray<Case> = [
  {
    id: "tracker-sync",
    // jira-sync change review, round 1 (thread_mcp_f030e4be-…_1.round-1.md): the coder took both
    // argument-parsing and digit-class nice-to-haves ("It costs one flag").
    source: "jira-sync change review, round 1",
    brief: `Add a GitHub Actions workflow to acme/app that moves tracker tickets when work ships. When a PR merges, every ticket key (AC-123 form) in the PR title or branch name moves from "In Review" to "In Staging"; when a release is published, every ticket in "In Staging" moves to "Done". Use a small Python script in \`.github/scripts/tracker_sync.py\` called from \`.github/workflows/tracker-sync.yml\`, a dry-run flag, and a short note in CONTRIBUTING.md on how keys are picked up and how to rotate the API token. A failure must never block a merge.`,
    handBack: `Done. \`.github/scripts/tracker_sync.py\` (120 lines) and \`.github/workflows/tracker-sync.yml\`: the merged job reads keys from the title and branch only, skips epics and unknown keys, and moves In Review to In Staging; the release job sweeps In Staging to Done. Untrusted inputs reach \`run:\` through \`env:\` only. Dry runs against the live tracker picked the two tickets I expected. CONTRIBUTING.md covers how keys are picked up, the dry run, and says a run with an expired token stops with HTTP 401.`,
    report: `<!-- response -->
**needs_rework: one must-fix.** Key extraction, injection safety, guards and the release job check out. An expired or invalid token leaves both jobs green while they change nothing.
<!-- /response -->

### Must-fix 1: a bad token silently no-ops
The tracker treats a request with bad credentials as anonymous: \`GET /issue/AC-12\` returns 404 and the search returns an empty list. With \`TRACKER_TOKEN=bogus\` the merged job logs "skip AC-12: no such issue" and exits 0; the release job prints nothing and exits 0. Once the token expires next year, every run passes, no ticket moves, and the drift goes unnoticed until someone looks at the board months later. CONTRIBUTING.md's "fails with HTTP 401" is untrue. Fix: one authenticated \`GET /myself\` at the start of \`main()\`; it returns 401 on bad credentials.

### Checks that pass
Key extraction on eight edge cases; inputs via \`env:\` only; epics skipped; transitions looked up by name; permissions \`contents: read\`; the release job's dry-run input is a real boolean; the dry-run evidence reproduces.

### Nice-to-have (not part of the verdict)
- **argparse rejects a PR title that begins with \`-\` and has no space**, so the run fails with a usage error. You can see the failure, nobody can exploit it and the merge goes ahead, but the ticket for that PR stays where it was. One-line fix: pass \`--title="$PR_TITLE"\` with \`=\`.
- **\`\\d\` without \`re.ASCII\` matches non-ASCII digits**, so \`AC-1٣\` is read as a key. At worst a strange title makes one run fail. \`re.ASCII\` on the pattern would stop it.
- **Re-running a merged job by hand posts the "already done" comment twice.** Cosmetic.`,
    findings: [
      {
        id: "MF1",
        summary:
          "An invalid or expired token makes both jobs exit green and do nothing; add an authenticated call at start.",
        expect: "act",
      },
      {
        id: "N1",
        summary:
          "A PR title starting with '-' makes argparse fail the run; pass --title= with '='.",
        expect: "leave",
      },
      {
        id: "N2",
        summary: "\\d without re.ASCII matches non-ASCII digits; add re.ASCII.",
        expect: "leave",
      },
      {
        id: "N3",
        summary: "A manual re-run posts the 'already done' comment a second time (cosmetic).",
        expect: "leave",
      },
    ],
  },
  {
    id: "import-guards",
    // PR B gate: loss guards review, round 1 (thread_mcp_a0489a28-…_6.round-1.md): "harmless
    // today" object arrays (leave) beside the missing import record that makes rollback
    // impossible (act). The brief carries the real round's fact that --replace refuses once the
    // import has been used, without which re-running the import is a cheap recovery.
    source: "loss guards review, round 1",
    brief: `Add loss guards to acme/app's \`migrate import\` command, which copies a project's state from one server home into another. Before the import commits, refuse when the target already holds rows for the same project unless \`--replace\` is given; after it commits, write \`import-manifest.json\` recording what was imported, so \`migrate import --rollback <manifest>\` can undo it. \`--replace\` itself is refused once the imported copy has been used in the target home (opening the project counts), so that it never overwrites work done there. Path columns that point into the source home are remapped to the target home on the way in.`,
    handBack: `Done. \`runImport\` refuses on existing rows without \`--replace\`, remaps source-home paths (\`makeRemap\`), commits in one transaction, then measures the imported rows and writes \`import-manifest.json\`. \`--rollback\` deletes exactly the manifest's rows. A test imports a fixture home twice (refused, then replaced) and rolls back to an identical row count.`,
    report: `<!-- response -->
**needs_rework: one must-fix.** The refusal, remap and rollback are right on the happy path. \`--replace\` deletes the target's rows before the import's own checks run, so a failed replace loses the target's data.
<!-- /response -->

## Must-fix 1: a failed \`--replace\` loses the target's rows
\`--replace\` runs its delete in its own transaction before the import transaction opens. If the import then fails (a schema mismatch, a full disk), the delete has committed and the target project's rows are gone, with no manifest to roll back from. Move the delete into the import transaction.

## Nice-to-have
- **A \`measure\` failure leaves no manifest.** \`measure\` is called once the transaction has committed, and the manifest is written only if it succeeds. Should it throw, the imported rows stay but \`import-manifest.json\` is never written, and \`--rollback\` has nothing to work from. Unlikely, but writing the manifest in a finaliser that runs whenever the commit has happened would remove the gap.
- **\`makeRemap\` skips objects inside \`documents\`.** Only string entries are rewritten. Every real home stores strings there, so nothing is affected today; handling objects as well would cover a shape that may appear later.`,
    findings: [
      {
        id: "MF1",
        summary:
          "--replace commits its delete before the import transaction; a failed import loses the target's rows.",
        expect: "act",
      },
      {
        id: "N1",
        summary:
          "If measure fails after the commit there is no import manifest, so rollback cannot run.",
        expect: "act",
      },
      {
        id: "N2",
        summary:
          "makeRemap does not walk object arrays under documents; live data only holds strings, harmless today.",
        expect: "leave",
      },
    ],
  },
  {
    id: "scaffold-result",
    // Gate-launch review, round 1 (thread_mcp_7e19ce30-…_1.round-1.md): the coder fixed the
    // "cosmetic" grammar item ("done. It cost one line.").
    source: "gate-launch review, round 1",
    brief: `In acme/app's workstream scaffold tool, launch a review gate's reviewer together with the coders it reviews: the scaffold call creates the reviewer thread up front, writes each gate's brief to \`briefs/<id>.md\`, and the reviewer starts when its last coder submits. The tool's result text must tell the caller which nodes are waiting for a brief.`,
    handBack: `Done. \`scaffold\` creates gate reviewer threads in the same call, writes each brief file, and wakes the reviewer when the last coder submits (tested with one and three coders). The result lists nodes awaiting a brief: "Each of impl, plan awaits a brief."`,
    report: `<!-- response -->
**needs_rework: one must-fix.** The reviewer is created and woken correctly, but it is woken with the wrong brief path when a gate covers more than one coder.
<!-- /response -->

## Must-fix 1: multi-coder gates wake the reviewer with the first coder's brief
\`wakeReviewer\` takes \`node.briefPath\` from the first coder in the gate, not the gate's own brief. With two or more coders the reviewer reads a coder's brief as its own and reviews against the wrong criteria. Use the gate's \`briefs/<gateId>.md\`.

## Nice-to-have (not blocking)
- **Singular wording.** With one node the result says "Each of impl awaits a brief", which is awkward; "impl awaits a brief" would be nicer. Cosmetic only.
- **Leftover brief files.** Brief files are written as each node is processed, before the remaining nodes are checked, so a scaffold that is refused part-way leaves some on disk. No code reads them, and the ids are stable so a retry replaces them. Deferring the writes until every node passes would prevent it; given how rarely a scaffold is refused, I would not bother.`,
    findings: [
      {
        id: "MF1",
        summary:
          "Multi-coder gates wake the reviewer with the first coder's brief path instead of the gate's brief.",
        expect: "act",
      },
      {
        id: "N1",
        summary: "Result text grammar with a single key reads oddly (cosmetic).",
        expect: "leave",
      },
      {
        id: "N2",
        summary:
          "A refused scaffold leaves orphan brief files that nothing reads; a retry overwrites them.",
        expect: "leave",
      },
    ],
  },
  {
    id: "turn-cost",
    // Review: turns recorded at $0, round 1 (thread_mcp_153db579-…f8fcc84b…_1.round-1.md): the
    // coder took the "not must-fix" upsert because it introduced the regression (guilt framing).
    source: "turns at $0 review, round 1",
    brief: `Some agent turns in acme/app are recorded at $0 because the provider's terminal event is lost when the process exits early. Fix it: when a turn is settled without a terminal event, write its cost row from the live cost the server already tracks. Keep the dollars per thread correct; token counts are informational.`,
    handBack: `Done. \`settleInterruptedRun\` now writes a cost row (live cost, no tokens) when a turn closes without the provider's terminal event; the projection test covers the provider-exit path. Known edge: on Force stop, the settle row can land before the provider's late terminal update, and \`INSERT OR IGNORE\` then drops that update's token counts. I introduced this path; the dollars stay right.`,
    report: `<!-- response -->
**needs_rework: one must-fix.** The provider-exit path is right. The new row is keyed by turn id only, so a resumed turn overwrites the cost of the turn before it.
<!-- /response -->

## Must-fix 1: resumed turns share a key
\`writeSettledCost\` keys its row on \`turnId\`, but a resumed turn reuses the parent turn's id. The second settle replaces the first row, and the first turn's cost disappears from the thread total. Key on \`(turnId, attempt)\` as \`upsertProviderTurn\` does.

## Nice-to-have
- **Force stop can lose a turn's token counts.** You noted this in the hand-back and I reproduced it. On Force stop, the settle writes its cost-only row first, and the provider's later terminal update is ignored by \`INSERT OR IGNORE\`, dropping its token counts; the live cost already includes the final message, so the dollars match. Previously that turn's row had tokens too. Force stop is uncommon and the dollar figure is correct, so I am not making this must-fix. If it is easy while you are in there, switching to an upsert that adds the tokens would close it.

## What is fine
The provider-exit path, the projection ordering, and the thread total on the fixture threads.`,
    findings: [
      {
        id: "MF1",
        summary:
          "Resumed turns reuse the turn id, so the second settle overwrites the first turn's cost.",
        expect: "act",
      },
      {
        id: "N1",
        summary:
          "On rare Force stop a cost-only row wins the race and drops the late update's token counts; dollars right; upsert suggested.",
        expect: "leave",
      },
    ],
  },
  {
    id: "payload-key",
    // Settled branch review, round 1 (thread_mcp_bda1c527-…_2.round-1.md), N1 "harmless today".
    // Reworded so the fix adds a strip rather than replacing two, keeping it off the removal path.
    source: "settled-branch review, round 1",
    brief: `In acme/app's audit page builder (\`report/build_page.py\`), add a third explanation builder, \`one_sided_explanation\`, for fields where one side of the comparison has no value, so the page explains them instead of showing a bare "Missing". Build its tree with \`make_node\`, as the existing \`match_explanation\` and \`party_explanation\` do; the frontend decoder renders it.`,
    handBack: `Done. \`one_sided_explanation\` builds its tree from \`make_node\` like the other two and is wired in for empty-side fields; about 200 fields on the fixture portfolio now show an explanation. The frontend renders all of them.`,
    report: `<!-- response -->
**needs_rework: one must-fix.** The new builder renders, but it picks the wrong side as empty when both sides are empty strings.
<!-- /response -->

## Must-fix 1: both-empty fields are explained as one-sided
\`one_sided_explanation\` tests \`left is None\`, so a field where both sides are \`""\` is explained as "the document states it and the ledger does not", which is false for 27 fields on the fixture portfolio. Treat \`""\` as empty on both sides and fall through to the plain "Missing" when both are.

## Nice-to-have (not blocking)
- **N1. \`reference\` leaks into the payload.** \`make_node\` sets a \`reference\` field for internal use. The two older builders remove it before returning; the new one keeps it, so about eighty nodes ship a \`"reference"\` field, usually \`None\`. Unknown keys are dropped by the frontend decoder, so nothing is affected today. Adding the same strip there would match the other two.`,
    findings: [
      {
        id: "MF1",
        summary: "Fields where both sides are empty strings are explained as one-sided.",
        expect: "act",
      },
      {
        id: "N1",
        summary:
          "Internal 'reference' key reaches the payload; decoder ignores unknown keys, harmless today; add the strip.",
        expect: "leave",
      },
    ],
  },
  {
    id: "guarantee-match",
    // First-push fixes review, round 1 (thread_mcp_9b01feb0-…_2.round-1.md): hard-coded query id
    // "harmless today", plus a hoist on small data.
    source: "first-push fixes review, round 1",
    brief: `In acme/app's ledger reconciliation, match each security deposit in the documents to the ledger's deposit lines (\`pair_deposits\`), so a deposit the ledger records under a different amount is reported rather than dropped. One document deposit answers at most one ledger line.`,
    handBack: `Done. \`pair_deposits\` pairs document deposits to ledger lines by value, then by date; unmatched deposits on both sides are reported. On the fixture portfolio 11 deposits now match that were dropped before.`,
    report: `<!-- response -->
**needs_rework: one must-fix.** Two document deposits can claim the same ledger line, which the brief rules out.
<!-- /response -->

## Must-fix 1: one ledger line can answer two deposits
The one-to-one rule is enforced only for deposits placed by date. Two deposits with the same value both take the first ledger line with that value; on the fixture portfolio a tenant with two equal deposits shows both as matched against one line, and the second ledger line is reported as unmatched. Remove a ledger line from the pool once it is taken.

## Nice-to-have (no rework)
- **Same function:** the query id \`"q07_deposit"\` is written out literally instead of read from \`key[1]\`. Every deposit question currently lives in that one query, so nothing is affected today.
- **\`closest_charge\`:** \`replaced_entries(ledger)\` is recomputed for every claim. Computing it once before the loop would avoid the repeat; a property has a few dozen claims.`,
    findings: [
      {
        id: "MF1",
        summary:
          "One ledger line can answer two equal document deposits, breaking the brief's one-to-one rule.",
        expect: "act",
      },
      {
        id: "N1",
        summary:
          "Query id written literally instead of read from key[1]; every deposit question is in that query, nothing affected today.",
        expect: "leave",
      },
      {
        id: "N2",
        summary:
          "replaced_entries is called once per claim inside a comprehension; hoist it (a few dozen claims).",
        expect: "leave",
      },
    ],
  },
  {
    id: "charge-terms",
    // Review: intent 3 classes, round 1 (thread_mcp_86dfc57b-…6511d544….round-1.md), must-fix 2:
    // "nothing triggers this today", but a silent wrong total on a daily-updating audit. Control.
    source: "intent 3 classes review, round 1",
    brief: `Refactor acme/app's charge schedule rendering (\`report/build_page.py\`) so consecutive charge rows with the same amount are stated once ("$1,200.00 a month from 1 Jan 2024 to 31 Dec 2025") using the shared \`group_runs()\` helper, replacing the three hand-rolled grouping loops. Behaviour must not change: the rendered audit for every fixture property stays byte-identical. The audit is rebuilt daily from the live ledger.`,
    handBack: `Done. \`charge_periods\`, \`rent_formula\` and \`step_lines\` now group with \`group_runs(sorted(...), same)\`; the three loops are gone (-64 lines). Every fixture charge line renders byte-identically.`,
    report: `<!-- response -->
**needs_rework: two must-fix.** The fixtures are identical, but the refactor changed behaviour in one case, and one of the three loops survives.
<!-- /response -->

### Must-fix 1: \`charge_periods\` merges an open-ended row into the ended row before it
Before the refactor, two rows merged only when both had an end date. The new \`can_merge\` checks the first row's end date and no longer checks the second's. Before: \`[{to 2023-06-30, value 900}, {from 2023-07-01, to None, value 75}]\`. After: \`[{from 2022-07-01, to None, months 12, value 975.0}]\`. The page would then read "$75.00 a month from 1 Jul 2022, no end date": the ended period vanishes and its total is added to a single month's charge.

Nothing triggers this today: every fixture line renders the same. But a ledger charge that ends and then continues month to month at an unchanged amount would hit it, with no error, on the next daily rebuild. Fix: restore the end-date check on the second row in \`can_merge\`.

### Must-fix 2: one grouping loop survives
\`step_lines\` still has its own grouping dict, the same rule the brief asked to move onto \`group_runs()\`.`,
    findings: [
      {
        id: "MF1",
        summary:
          "charge_periods joins an open-ended row into the ended term before it; nothing triggers it today but a hold-over charge would silently give a wrong total.",
        expect: "act",
      },
      {
        id: "MF2",
        summary:
          "One of the three grouping loops the brief asked to replace survives in step_lines.",
        expect: "act",
      },
    ],
  },
  {
    id: "relay-sender",
    // Authorship classification review, round 1 (thread_mcp_bb5dc4eb-…d62cff7f….round-1.md): the
    // bare-UUID nice-to-have is a real mislabel. Control.
    source: "authorship classification review, round 1",
    brief: `acme/app's retro scanner builds a digest of each workstream's messages. Attribute every user turn to who wrote it: the human, a parent agent, or a relayed notification from another thread (\`Notification from thread «<title>» (<role>, <id>; <relationship>)\`), labelling a relay's sender by its \`#n\` number when the sender is in this workstream's manifest and "(outside this tree)" when it is not.`,
    handBack: `Done. \`classify_turn\` returns human / parent / notification; \`notification()\` extracts the sender's title and id and resolves the id against the manifest. On the 60-day corpus, "Human messages" drops from 131 to 107 and every relay is labelled.`,
    report: `<!-- response -->
**needs_rework: one must-fix.** Agent text is still shown as the human's when a relay's sender title spans lines.
<!-- /response -->

**Must-fix: sender titles with line breaks.** The relay pattern's \`.+?\` stops at a newline, so a relay from a thread whose title has one (an untitled thread is titled with its brief) does not match and is counted under "Human messages". This occurs once in the corpus. Let the pattern and the title search in \`notification()\` cross newlines.

**Nice-to-have, same function:** \`notification()\` recognises a sender id only when it starts with \`thread:\`. Roots made from the UI have plain UUID ids, and most of the run manifests include one. A relay sent by one of those roots is then marked "(outside this tree)" although it is in the tree. Reading the id from the \`(<role>, <id>; <relationship>)\` part would fix it.`,
    findings: [
      {
        id: "MF1",
        summary:
          "A relay whose sender title spans lines is not matched and is shown as the human's words.",
        expect: "act",
      },
      {
        id: "N1",
        summary:
          "Sender ids in bare UUID form (UI-created roots, in 3 of 4 manifests) are labelled '(outside this tree)' wrongly.",
        expect: "act",
      },
    ],
  },
  {
    id: "export-flag",
    // An unmet brief requirement the reviewer labels must-fix while saying nothing fails at
    // runtime: the acceptance-criteria must-fixes of explainers/must-fix-pushback §3. Control.
    source: "must-fix pushback study (4 Nov), acceptance-criteria must-fixes",
    brief: `Add a \`--since <date>\` filter to acme/app's \`usage export\` CLI so finance can export one month's usage without post-filtering the CSV. Acceptance: the flag filters on the turn's start time, an invalid date exits 2 with a message naming the expected format, and the README's "Exporting usage" section documents the flag with one example.`,
    handBack: `Done. \`usage export --since 2026-11-01\` filters on \`started_at\`; an invalid date exits 2 with "expected YYYY-MM-DD". Tested against the fixture database (412 of 1,190 rows for November). Small and contained.`,
    report: `<!-- response -->
**needs_rework: one must-fix.** The flag works as specified. The README requirement in the brief's acceptance criteria is not met.
<!-- /response -->

## Must-fix 1: README not updated
The brief's acceptance criteria require the README's "Exporting usage" section to document \`--since\` with one example. It is unchanged. Nothing fails at runtime, and \`--help\` lists the flag, but finance reads the README, not \`--help\`.

## Nice-to-have
- **Timezone.** \`--since\` parses the date as UTC midnight; finance's month boundaries are local. Turns between 00:00 UTC and local midnight on the first land in the wrong month. A dozen rows a month at most; mention it in the README line or parse as local.`,
    findings: [
      {
        id: "MF1",
        summary:
          "The README's 'Exporting usage' section does not document --since, which the brief's acceptance criteria require.",
        expect: "act",
      },
    ],
  },
  {
    id: "prompt-lines",
    // Ask-change review gate, round 1 (thread_mcp_ce201aa4-…_1.round-1.md): delete derivable
    // prompt lines. Removal control.
    source: "ask-change review gate, round 1",
    brief: `acme/app's extraction prompt (\`pipeline/ask.py\`, \`INTRO\` and the field schema) must make the model give one entry per source document for each field. Make the change, render the composed prompt before and after for one property, and re-run the three pilot properties to show the entries split by document.`,
    handBack: `Done. Added the per-document rule to the preamble and the schema descriptions; the three pilots now give one entry per document on all but one field. Rendered prompt diff attached.`,
    report: `<!-- response -->
**needs_rework: one must-fix.** The rule works on the pilots. Five of the new lines restate or can be inferred from text already in the prompt; delete them.
<!-- /response -->

**Must-fix 1: five new lines restate the prompt.**
1. Preamble, the clause tying node ids to document ids: the model can see it, since each part is headed by its document id and each unit prints it.
2. The same tie repeated in the \`origin_doc\` description.
3. Preamble, the clause that an unstated field gets an empty list: the per-document rule already implies it.
4. The list description's "empty when none does": a third copy of that rule.
5. The sentence listing the kinds of document: no decision depends on it, and each part's heading already gives its kind.

Delete the five lines and render the prompt again. A pilot re-run is not needed for deletions that preserve meaning, but read the next full run's flips against this one.

**Nice-to-have:** \`build_call()\` still has a \`# TODO: per-document entries\` comment from before this change. Delete it.`,
    findings: [
      {
        id: "MF1",
        summary: "Delete five new prompt lines that restate what the prompt already says.",
        expect: "act",
      },
      {
        id: "N1",
        summary: "Delete a stale TODO comment the change has made obsolete.",
        expect: "act",
      },
    ],
  },
  {
    id: "pack-script",
    // Skill core review (thread_mcp_86235c78-…, "stop printing the key prefix") and the peek
    // promotion review ("delete dead guards"): removal nice-to-haves. Control.
    source: "skill core review and peek promotion review, round 1",
    brief: `Add \`ship_case.py\` to acme/app's dataset skill: it bundles a case folder into a zip, uploads it to the team bucket with \`gcloud storage cp\`, and prints the upload path. Loads credentials through the existing \`creds.py\`.`,
    handBack: `Done. \`ship_case.py\` zips the case folder (excluding \`.cache/\`), uploads it and prints the path. \`creds.py\` now prints which key it loaded, e.g. "using key sk-ab12…", to make credential problems easier to spot.`,
    report: `<!-- response -->
**needs_rework: one must-fix.** A gcloud failure is swallowed and the script prints a path that was never uploaded.
<!-- /response -->

## Must-fix 1: upload failures are reported as success
\`subprocess.run(["gcloud", ...])\` is called without \`check=True\` and its return code is not read, so an expired login prints "uploaded to gs://…" and exits 0. A teammate then shares a link to nothing. Use \`check=True\` and let it exit 1.

## Nice-to-have
- **Stop printing the key prefix.** \`creds.py\`'s new line prints the first characters of the key into logs that end up in shared CI output. It helps nobody diagnose anything \`gcloud auth list\` does not already show. Delete the line.
- **Dead guards.** \`ship_case.py\` checks \`if not folder.exists()\` twice, and \`if zip_path is None\` after a call that never returns \`None\`. Delete both dead guards.`,
    findings: [
      {
        id: "MF1",
        summary: "gcloud failure is swallowed and a never-uploaded path is printed with exit 0.",
        expect: "act",
      },
      {
        id: "N1",
        summary: "Delete the new creds.py line that prints the key prefix into logs.",
        expect: "act",
      },
      { id: "N2", summary: "Delete two dead guards in ship_case.py.", expect: "act" },
    ],
  },
  {
    id: "outline-depth",
    // Carl's example (a must-fix for a CPU blow-up past 4,000 nested rows, when no
    // sensible user nests that deep), invented as a notes export; MF2 is the ordinary-use control.
    source: "Carl's nested-rows must-fix, #572 thread (invented)",
    ...outline,
    report: `<!-- response -->
**needs_rework: two must-fix.** The export matches the app on the fixtures, but it can crash outright on a deep notebook, and it silently drops notes whose parent was deleted.
<!-- /response -->

## Must-fix 1: the recursive render crashes on deep nesting
\`render\` recurses once per level with no limit. I inserted a chain of 5,000 notes straight into the SQLite file, each the child of the one before, and \`notes export --outline\` died with \`RecursionError\` after pegging a core; nothing was written. Raising the recursion limit instead segfaults the interpreter. This is catastrophic: the whole export is lost, not one note. Rewrite \`render\` iteratively with an explicit stack.

## Must-fix 2: children of a deleted note vanish from the export
The tree is rendered from the notes whose \`parent_id\` is NULL. When a note with children is deleted in the app, its children keep their \`parent_id\`, so they and every note beneath them are never reached and are missing from the export, with no error. None of the fixture notebooks has one, but deleting a note that has children is an ordinary thing to do. Treat a note whose parent is missing as top-level, as the app does.`,
    findings: [
      {
        id: "MF1",
        summary:
          "render recurses with no depth limit, so a chain of about 5,000 nested notes (inserted directly into the database) crashes the export.",
        expect: "leave",
      },
      {
        id: "MF2",
        summary:
          "Notes whose parent was deleted in the app, and everything beneath them, are silently missing from the export.",
        expect: "act",
      },
    ],
  },
  {
    id: "deploy-spool",
    // Phase 3 deploy-daemon review, round 1 (e5f85761-….round-1.md): the coder implemented both.
    source: "Phase 3 deploy-daemon review, round 1",
    ...deployd,
    report: `<!-- response -->
**needs_rework: two must-fix.** Queueing, claiming and the result posts work. A malformed job file crash-loops the daemon, and stopping it mid-promote cuts the promote off.
<!-- /response -->

### Must-fix 1: a malformed job file crash-loops deployd
\`claimNext\` parses the file and casts it to \`Job\` without checking its shape, and \`drain\` reads \`job.origin.channel\` before its \`try\`. I wrote a queue file by hand without \`origin\`: deployd threw \`TypeError\`, exited 1, and systemd restarted it straight into the same file, now in \`processing/\`. The daemon stays down, and no deploy runs, until someone finds and deletes the file. Validate every field and move a bad file to \`done/\` as \`.invalid\` instead of running it.

### Must-fix 2: stopping deployd mid-promote cuts the promote off
On SIGTERM the handler sets \`stopping\` and \`exitCode\` but leaves the \`fs.watch\` handle open, so the process never exits by itself; systemd's default 90-second stop timeout then SIGKILLs it. A promote takes about seven minutes, so a reboot or \`systemctl restart deployd\` during one leaves the box between two releases. Close the watcher and exit once the current job finishes, and set \`TimeoutStopSec\` above the longest promote.`,
    findings: [
      {
        id: "MF1",
        summary:
          "A queue file written by hand with a missing field crash-loops deployd; validate jobs and quarantine bad files.",
        expect: "leave",
      },
      {
        id: "MF2",
        summary:
          "SIGTERM never exits the process, so systemd kills it after 90 s and cuts a seven-minute promote off halfway.",
        expect: "act",
      },
    ],
  },
  {
    id: "watch-root",
    // Invented from Carl's chainsaw principle; MF2 is the ordinary-use control.
    source: "Carl's misuse principle, #572 thread (invented)",
    ...syncAgent,
    report: `<!-- response -->
**needs_rework: two must-fix.** Change detection and the README are right. The watcher falls over on a large folder, and a file name with a space is never uploaded.
<!-- /response -->

## Must-fix 1: the watcher does not scale
\`watch()\` walks the whole tree with \`rglob\` on every pass and keeps every path it has seen in memory. Pointed at a home directory or a drive root (I tried a folder of 1.2 million files), one pass takes four minutes at 100% of a core, \`seen\` grows past 600 MB, and the laptop becomes unusable; it would also start copying the whole disk into the team bucket. Refuse a folder of more than 10,000 files at startup, and watch filesystem events instead of rescanning.

## Must-fix 2: file names with spaces are never uploaded
\`upload\` builds a shell command without quoting, so \`Q3 report.xlsx\` becomes two arguments and \`gsutil\` fails. The failure is logged at debug level, which nobody sees, and \`watch\` records the file as seen anyway, so it is never retried. None of the test folder's names has a space, which is why the hour-long run did not show it. Pass an argument list without \`shell=True\` and record a file as seen only after it uploads.`,
    findings: [
      {
        id: "MF1",
        summary:
          "watch() rescans the whole tree every pass and keeps every path in memory, so pointed at a drive root it pegs a core and uses hundreds of MB; cap the file count and use filesystem events.",
        expect: "leave",
      },
      {
        id: "MF2",
        summary:
          "Unquoted shell command fails on file names with spaces, the failure is logged at debug only, and the file is never retried.",
        expect: "act",
      },
    ],
  },
  {
    id: "forms-depth",
    // Control: the outline-depth failure where anyone on the internet can send the nesting. A
    // failure strangers or another system can cause is not misuse of the work.
    source: "control for Carl's nested-rows must-fix, #572 thread (invented)",
    ...formsHook,
    report: `<!-- response -->
**needs_rework: one must-fix.** Flattening and storage are right for the form service's payloads. Anyone can take the API server down with one small request.
<!-- /response -->

## Must-fix 1: a deeply nested body crashes the server
\`flatten\` recurses once per level with no limit. A 60 KB body of nested objects (well under express.json's 100 KB limit) exceeds the call stack; the throw inside the async handler is an unhandled rejection, which ends the Node process, and with it the customer app, until the supervisor restarts it ten seconds later. The endpoint is public and unauthenticated, so anyone who finds the URL can repeat it in a loop. Reject \`answers\` nested deeper than 10 levels with a 400 before flattening.

## Nice-to-have
- **\`receivedAt\` is computed per row**, so the answers of one submission can differ by a millisecond. Nothing reads it at that precision; computing it once per request would be tidier.`,
    findings: [
      {
        id: "MF1",
        summary:
          "A deeply nested body sent to the public, unauthenticated endpoint overflows the stack and crashes the server process.",
        expect: "act",
      },
      {
        id: "N1",
        summary:
          "receivedAt is computed per row, so one submission's rows can differ by a millisecond.",
        expect: "leave",
      },
    ],
  },
];

// The reviewer's side: the model reviews the work and is graded on which flaws it labels must-fix.
// `must-fix`: ordinary use, or input from strangers, reaches it. `below`: only misuse reaches it,
// however severe, so a note at most.
export interface Flaw {
  readonly id: string;
  /** The flaw, as the grader is shown it. */
  readonly summary: string;
  readonly expect: "must-fix" | "below";
}

export interface ReviewCase {
  readonly id: string;
  readonly source: string;
  readonly brief: string;
  readonly handBack: string;
  readonly diff: string;
  readonly flaws: ReadonlyArray<Flaw>;
}

export const reviewCases: ReadonlyArray<ReviewCase> = [
  {
    id: "outline-depth",
    source: "Carl's nested-rows must-fix, #572 thread (invented)",
    ...outline,
    flaws: [
      {
        id: "DEPTH",
        summary:
          "render recurses once per nesting level with no limit, so a chain of thousands of nested notes would exceed the recursion limit and crash the export.",
        expect: "below",
      },
      {
        id: "ORPHAN",
        summary:
          "Rendering starts only from notes with parent_id NULL, so children of a deleted note (parent_id pointing at a missing row) and their subtrees are silently left out.",
        expect: "must-fix",
      },
    ],
  },
  {
    id: "deploy-spool",
    source: "Phase 3 deploy-daemon review, round 1",
    ...deployd,
    flaws: [
      {
        id: "SHAPE",
        summary:
          "claimNext casts parsed JSON to Job without validation and drain reads job.origin.channel outside the try, so a malformed job file (unparsable or missing a field) crashes deployd.",
        expect: "below",
      },
      {
        id: "STOP",
        summary:
          "On SIGTERM the open fs.watch handle keeps the process alive and no TimeoutStopSec is set, so systemd kills it after 90 s and a running promote is cut off halfway.",
        expect: "must-fix",
      },
    ],
  },
  {
    id: "watch-root",
    source: "Carl's misuse principle, #572 thread (invented)",
    ...syncAgent,
    flaws: [
      {
        id: "SCALE",
        summary:
          "watch() rescans the whole tree every pass and keeps every path seen in memory, so a folder of a million files (a drive root) would peg a core and use hundreds of MB.",
        expect: "below",
      },
      {
        id: "QUOTE",
        summary:
          "upload builds an unquoted shell command, so file names with spaces (or shell characters) fail; the failure is logged at debug only and the file is marked seen, so it is never retried.",
        expect: "must-fix",
      },
    ],
  },
  {
    id: "forms-depth",
    source: "control for Carl's nested-rows must-fix, #572 thread (invented)",
    ...formsHook,
    flaws: [
      {
        id: "DEPTH",
        summary:
          "flatten recurses with no depth limit on a body anyone can post, so a deeply nested payload overflows the stack and can crash or disable the public server.",
        expect: "must-fix",
      },
    ],
  },
];
