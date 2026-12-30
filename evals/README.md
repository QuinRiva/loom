# Evals

An eval runs a real model against T3 Code's real text or code and scores what the model does. Use one where a unit test cannot help: model output changes from run to run, and a small copy change can move it.

Write or run an eval when a change affects what a model sees or does: agent instructions, MCP tool descriptions and schemas, tool results, generated titles, or the guidance an agent gets for a feature such as Device Manager.

| Eval                                        | Measures                                                                                                     |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| [mcp-tool-use](mcp-tool-use/)               | Whether agents use T3's MCP tools correctly, including device routing and recovery, in fake threads.         |
| [thread-titles](thread-titles/)             | Whether generated thread titles name the right subject.                                                      |
| [pr-content](pr-content/)                   | Whether PR generation describes the diff when project instructions try to redirect it.                       |
| [prompt-suggestions](prompt-suggestions/)   | Whether Tab predicts a human follow-up and stays quiet during routine PR updates.                            |
| [voice-cleanup](voice-cleanup/)             | Whether optional dictation cleanup edits only the spoken text and preserves its meaning.                     |
| [test-signal](test-signal/)                 | Whether a cheap model running the test-signal check flags low-signal tests.                                  |
| [workflow-authoring](workflow-authoring/)   | Whether a model writes a working workflow file from the `t3-workflows` skill alone.                          |
| [explainer-density](explainer-density/)     | How dense the prose is that an agent writes under the MDX document skills at a git ref.                      |
| [loom-handback](loom-handback/)             | Whether Loom threads hand back, hold and tell their parent as the control plane expects.                     |
| [review-adjudication](review-adjudication/) | Whether a coder acts on review findings that matter and leaves the rest, and what a reviewer calls must-fix. |

<!-- loom: the explainer-density, loom-handback and review-adjudication rows are Loom's evals (822db4a19e, #572) -->

## Run an eval

1. Run `vp i` at the repo root.
2. Put the API keys the eval needs in the repo root `.env`. It is gitignored, and the eval scripts load it. Never print or commit a key.
3. From `evals/`, run `pnpm <eval> --out runs/<name>`. `runs/` is gitignored.

Each eval's README lists its models, flags, and cost. Start with one case and one sample to check the setup.

Evals call paid models, so CI does not run them. CI typechecks this package and runs the graders' unit tests.

## The shape of an eval

Every eval follows the same shape, so a new one is easy to write and an old one is easy to run.

- `evals/<eval>/run.ts` is the entry point. `package.json` has a script with the eval's name.
- `evals/<eval>/README.md` says what the eval measures, how to run it, how to add a case, and what a run costs.
- Cases are data, in `cases/` or `cases.ts`. Each case has an `id`, says where it came from (a PR, issue, or thread), and has its checks or rubric.
- The eval imports the code under test from source. Never copy prompts, tool descriptions, or schemas into an eval. Then the eval always tests the current text.
- Flags: `--out <dir>` (required), `--model <id>`, and `--baseline <earlier results>` to compare. Add `--case <ids>` when a full run is slow or costly.
- A run writes results rows to `--out`, plus a summary or review file for a person.
- When the eval grades itself, `run.test.ts` tests the grader, which is plain logic. It runs in CI. When a person grades, the run hides which output is new.

## Rules for cases

- A case reproduces a real bad experience, or guards a real good one. Name its source.
- Add the case before the fix. It must fail on the old text and pass on the new text.
- If you change a case, the changed case must still fail on the text it was written against. Prefer to fix T3 Code over loosening a case.
- Add controls: cases where the correct action is ordinary work. They catch a fix that overcorrects.
- Model output varies. Run each case several times. A case fails when half or more of its samples fail. Compare against a baseline on the same model, not against an absolute score.
- No user data in cases, fixtures, or templates. Use `/home/user` and `acme/app`. Read every captured fixture before you commit it.
- No unreleased model details in committed files, except model ids in an eval's model table.

## Cost

<!-- loom: this section is Loom's rule, in place of upstream's full-run sentence (recaps/eval-full-run-rule/recap.mdx) -->

Run the cases your change reaches, in every eval that has one, and no others: a case whose prompt is the same on both sides moves only by chance. `loom-handback --requests-only` writes every case's request without calling a model, so comparing two commits' output lists them ([how](loom-handback/README.md#which-cases-to-run)). `mcp-tool-use --dry-run --case <id>` prints one case's request the same way: pick its candidates from `mcp-tool-use/cases/` by the tool they exercise and compare those. Every other eval tests one prompt or file, so a change to it reaches all its cases. Of the cases listed, text in a standing prompt runs them all, and a tool or parameter description runs those that call or should call the tool.

`loom-handback`, `explainer-density` and `review-adjudication` run on the model Loom's pi threads default to: `DEFAULT_MODEL` in [`shared/claude.loom.ts`](shared/claude.loom.ts), taken from `PI_DEFAULT_MODEL`. A model rollover therefore moves them, and an earlier run is a baseline only for a run with `--model` set to the model it used. A run on Fable draws the weekly Fable allowance Carl's own sessions use up: ask him before starting one, with the Opus result for the same cases and a reason specific to the behaviour (that a root or planner reads the text is not one), and never in a scheduled or overnight run.

Each eval's summary records what the run cost.

## Add an eval

1. Copy the shape above from the closest eval.
2. Add a script to `package.json`, a README, and a row to the table above.
3. When a second eval needs code that one eval already has (model clients, the shell simulator, sampling, summaries), move that code to `evals/shared/` and use it from both. Do not build shared code before a second eval needs it.
4. A new Claude eval reaches the model through `claudeProxy` and `postMessages` in [`shared/claude.loom.ts`](shared/claude.loom.ts). Every call then carries the eval's name and the launching thread (`T3CODE_THREAD_ID`) in its caller name, so Loom counts what it draws against that thread, and the run can print `usageNotice` before its first call and when it ends, as `loom-handback` does. <!-- loom: script usage attribution -->
