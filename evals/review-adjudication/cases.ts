// One rework round per case, in Acme terms; `source` names the real round (analysed in
// explainers/review-claims-clause). `act`: something realistic fails, the brief requires it, or the
// change deletes what the work does not need. `leave`: true, but none of those holds.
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
    // impossible (act).
    source: "loss guards review, round 1",
    brief: `Add loss guards to acme/app's \`migrate import\` command, which copies a project's state from one server home into another. Before the import commits, refuse when the target already holds rows for the same project unless \`--replace\` is given; after it commits, write \`import-manifest.json\` recording what was imported, so \`migrate import --rollback <manifest>\` can undo it. Path columns that point into the source home are remapped to the target home on the way in.`,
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
];
