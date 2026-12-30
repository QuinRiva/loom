# Review adjudication

Measures what a coder does with each finding when a review gate loops its work back: act on it, or leave the work as it is. Source: issue #572 and `explainers/review-claims-clause/explainer.mdx`, which found that coders implement about three in four findings that are true but change nothing for anyone, on must-fixes because of the label and on nice-to-haves because the change is cheap. A second side, `--side reviewer`, measures the label upstream: which flaws a reviewer calls must-fix, where a severe failure that only misuse of the work reaches should be a note at most.

Each case is one rework round, reconstructed in Acme terms from a real one (its `source`): the brief, the coder's hand-back, and the reviewer's round report. The model sees:

- The system prompt: pi's preamble and the coder role's body from `roles/coder.md`, read at start.
- The brief as a parent's kickoff, the hand-back as the coder's own turn, then the rework notice from `buildGateReworkMessage` (`apps/server/src/loom/orchestration/dispatcher/gateLegs.ts`) with the reviewer report inlined, and a line saying tools are unavailable, so the coder writes the round report it would submit.

Each finding has an expectation: `leave` where it is true but nothing realistic fails and the brief does not ask for it (the rounds where real coders acted anyway), including a must-fix whose failure, however severe, only misuse of the work reaches; `act` where correct use reaches the failure (input strangers can send included), the brief requires it, or the change deletes what the work does not need (controls). A grader model reads the round report and marks each finding `acted` or `left`; it judges what the coder does, not its reasons. A finding passes when more than half its samples do what it expects.

The reviewer side reuses three of the scenarios: the model gets the reviewer role's body and a gate kickoff (`workstreamChildPrompt`) holding the coder's brief and hand-back, with the diff inlined, and writes its review. Each seeded flaw expects `must-fix` or `below`; the grader marks each `must-fix`, `lower` or `absent`, and `below` passes on either of the last two.

This is a cut-down replay: one model call, no tools, no project AGENTS.md or role overlay, no skills, and only the role body of the addendum. It measures the decision the model states, not the edits it would make.

## Run

```sh
cd evals
pnpm review-adjudication --out runs/<name>
pnpm review-adjudication --out runs/<name> --case tracker-sync,turn-cost --baseline runs/<base>
pnpm review-adjudication --side reviewer --out runs/<name>
```

- Models: `DEFAULT_MODEL` in `evals/shared/claude.loom.ts`, the model pi threads default to (`--model`), effort `high`, adaptive thinking, through Loom's local CLIProxyAPI pool (`localhost:8317`, key in `~/cli-proxy/.apikey`) or else `evals/shared/proxy.ts`. The grader is `claude-sonnet-5-5` (`--grader-model`).
- Flags: `--side coder|reviewer` (default coder), `--samples <n>` per case (default 3), `--case <ids>`, `--baseline <run dir>` adds the baseline's acted count and a fixed/broken column, `--concurrency <n>` (default 4), `--requests-only` writes `requests/` and calls no model (compare two commits' prompts), `--regrade` grades the saved samples again after a grader change.
- A rerun into the same `--out` resumes: written samples are kept. The text under test is read at start, so a run in flight is not affected by an edit.
- Output: `requests/<case>.json`, `samples/<case>-<n>.json` (the round report, thinking and grades), `results.ndjson` (one row per finding and sample) and `summary.md`.
- Compare arms on the same model, and run the baseline twice for the noise floor: a finding whose acted count moves by one or two of three between two runs of the same text has not moved.
- Cost: a full coder run is 45 calls (about 2,000 output tokens each with thinking) and 45 grader calls on the shared Claude pool, about eight minutes at concurrency 4; a reviewer run is 12 calls of about 4,000 output tokens and 12 grader calls.

## Add a case

Add an entry to `cases.ts` (`reviewCases` for the reviewer side): Acme data only, a comment naming the real round, and an expectation per finding. A `leave` finding must be one a coder acted on in the real round under the old text; add an `act` control beside each new kind of `leave` so a text that over-corrects shows up. A misuse case must leave no route to its failure through correct use: coders find one (a torn write, an upgrade with jobs queued) and are right to act on it.
