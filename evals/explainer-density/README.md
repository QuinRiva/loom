# Explainer density

Measures how dense the prose is when an agent turns a fact-dense investigation into one section of an explainer, under the MDX document skills at a given git ref. It answers whether the skills' own register (their sentence length) carries into what an agent writes, beyond the effect of a rule and an exemplar. Source: `plans/fact-dense-explanations/plan.mdx` §4.

The system prompt is the three files an agent reads before writing an explainer, read with `git show <ref>:<path>`: `skills/mdx-visual-explainer/SKILL.md`, `skills/mdx-doc-core/references/document-quality.md` and `skills/mdx-doc-core/references/exemplar.md`. The user prompt is a fact pack from `cases.ts`. Each `--skills-ref` is one arm. Pass a ref twice for a second run of that arm; the difference between the two is the noise floor.

## Run

```sh
cd evals
pnpm explainer-density --out runs/<name> --skills-ref <base> --skills-ref <change> --skills-ref <base>
```

- Model: `DEFAULT_MODEL` in `evals/shared/claude.loom.ts`, the model pi threads default to, at effort `high` with adaptive thinking, as pi sends it. Override with `--model` and `--effort`; [Cost](../README.md#cost) says what a Fable run needs.
- Route: `claudeProxy` in `evals/shared/claude.loom.ts`: loom's local CLIProxyAPI pool (`localhost:8317`, key in `~/cli-proxy/.apikey`) when that key exists, which is how pi reaches Claude on the cockpit machine; otherwise the `vibeproxy` provider in `~/.codex/config.toml`. Either way a run costs proxy quota, not a key. Each call names this eval and the launching thread, so Loom counts the run against that thread.
- Flags: `--samples <n>` per arm (default 5), `--concurrency <n>` (default 5).
- Output: `samples/<arm>-<case>-<n>.mdx` (the section each sample wrote), `results.ndjson` (one graded row per sample) and `summary.md` (one row per arm).
- Cost: the shared Claude subscription pool's five-hour quota, the same quota Carl's sessions draw on. Each arm and case has a prompt of about 20k tokens: a one-token request writes it to the prompt cache first, and that pair's samples, sent after it, read it at a tenth of the price or less. A four-arm run of five samples (20 samples on the one case) draws about 80k input tokens written to the cache, 400k read from it and 40k to 60k output, about $3 to $4 at pi's prices on Fable, most of it output; before the cache was shared it wrote all 400k, about $7 to $8. `summary.md` records the actual split. Before its first call the run prints what it expects to draw at pi's prices and where the five accounts stand, and after the summary what it drew.

## The grader

`grade.ts` scores each output. `run.test.ts` tests it.

- From `proseDensity.ts`, the lint's own module: sentences over 30 words, paragraphs over 100 words, bracketed inline-code citations.
- Mean sentence length over the document's prose (the paragraphs the lint reads, notes excluded). This is the primary metric for the register question.
- Shape D's three parts: a verdict line (the first prose line is bold-led and names the outcome, or a line opens `**Verdict`), a `<Table>`, and at least two bold-labelled paragraphs.
- Also counted: `<Sidenote>`s, em-dashes and words.

Read the samples behind any number that moved before drawing a conclusion.

## Add a case

Add an entry to `cases.ts`: an invented fact pack, never real data, with a source line naming the real document it mirrors.
