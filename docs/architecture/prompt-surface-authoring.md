---
manager_sessions:
  - id: af6a5fd4-012d-4bb8-af91-3e88cc5aa13f
    role: architecture
    authored_at: 2026-07-29T10:50:49.411Z
---

# Prompt surface authoring — roles, skills, and the surface map

Companion to [`tool-def-authoring.md`](./tool-def-authoring.md), which covers
one surface (the provider tool definition) in depth. This document maps **all**
the text surfaces a workstream thread's context is composed from, states each
surface's cost model and binding moment, and gives the authoring principles for
the two surfaces the tool-def doc does not cover: **role overlays**
(built-in `roles/*.md`, plus a project's `.t3code/roles/*.md` additions) and
**skills** (`skills/*/SKILL.md`).

The governing test is the same as for tool defs: every sentence is a
behavioural bet. What will the model _do_ after reading this, at the moment it
reads it — and what does keeping it ambiently present cost every turn that
never needed it?

## The surface map

A workstream thread's effective prompt is assembled from these surfaces. Each
lands at a different moment, binds at a different moment, and has a different
cost model. Place every rule at the surface read at its binding moment — and
priced for its actual applicability.

| Surface                    | Where it lives                                                                                                                                                                                                 | Lands                                                                             | Cost model                                                                                                        | Carries                                                                                                                                                                                                                                                             |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Preamble                   | `LOOM_PREAMBLE` in `apps/server/src/loom/prompt/prose.ts`, set as pi's `customPrompt` by the extension on every agent start                                                                                    | System prompt, first                                                              | Ambient × every thread, two sentences                                                                             | Who the model is; its presence is what makes pi render no tools, rules or docs sections                                                                                                                                                                             |
| Work-model prompt          | `WORK_MODEL_ADDENDUM` in `apps/server/src/loom/prompt/prose.ts` (composer-prepended, first in reading order); `CHILD_READERSHIP_CLAUSE` follows it for a thread with a parent, `ROOT_FINISH_CLAUSE` for a root | System prompt, every workstream thread                                            | Ambient × every thread                                                                                            | The shared mechanics all roles operate under (goals/tasks/workstream, outcomes, holds, the shared worktree) — role-agnostic by design; the readership clause says who reads a child and where its questions go, the finish clause when a root marks itself finished |
| Deferred capabilities line | `CAPABILITIES` in `apps/server/src/mcp/toolkits/workstream/families.ts`, rendered by `deferredCapabilitiesClause` (`loom/prompt/prose.ts`) at first compose, filtered by the role's resident tools             | System prompt, after the work-model addendum, every thread but the retro reviewer | Ambient × every thread, one sentence; static per thread, so cached                                                | What exists behind `tool_search` that the role does not keep resident: one phrase per family, anchored by a tool name; `families.test.ts` fails when a registered tool has no family                                                                                |
| Role overlay               | built-in `roles/<role>.md` + project `.t3code/roles/<role>.md` body, injected via `appendSystemPrompt`                                                                                                         | System prompt, every turn of every such thread                                    | **Ambient × role population** — paid by every turn of every thread with the role                                  | Role identity and doctrine that binds unconditionally for that role                                                                                                                                                                                                 |
| Roles catalogue            | First body line of each composed role (built-in ∪ project), harvested by `listRoleOverlays`                                                                                                                    | System prompt, threads whose tool profile can spawn                               | Ambient × delegation-capable threads × role count                                                                 | One line per role: what a spawner gets by choosing it — the first body line is written for this reader too                                                                                                                                                          |
| Skill (header)             | `SKILL.md` frontmatter `name` + `description`                                                                                                                                                                  | Ambient (the skill catalogue line)                                                | Ambient, but ~2 lines                                                                                             | The trigger: when to open the body                                                                                                                                                                                                                                  |
| Skill (body)               | `SKILL.md` body + references                                                                                                                                                                                   | Only when the model opens it                                                      | **On demand** — free until triggered                                                                              | Conditional protocol: procedures, format contracts, edge-case matrices                                                                                                                                                                                              |
| Tool def                   | `mcp/toolkits/workstream/prose.ts` (description) + `defs.ts` (params)                                                                                                                                          | Tool schema, every request that declares the tool                                 | Ambient for a resident tool, selection-time for a deferred one; pi renders no rules section under Loom's preamble | See [`tool-def-authoring.md`](./tool-def-authoring.md) — this doc does not restate it                                                                                                                                                                               |
| Kickoff (frame + brief)    | `workstreamChildPrompt` in `loom/prompt/prose.ts`, wrapping the spawn `brief`                                                                                                                                  | First turn, once                                                                  | One-shot, but anchors the whole thread                                                                            | The assignment: outcome owed, constraints, definition of done                                                                                                                                                                                                       |
| Goal context               | `buildGoalSystemPrompt` (subordinated for children)                                                                                                                                                            | System prompt, once per session                                                   | Ambient                                                                                                           | Background objective — explicitly subordinate to the brief                                                                                                                                                                                                          |
| Control-plane notices      | Dispatcher wake/resume/steer messages                                                                                                                                                                          | Mid-thread, as events occur                                                       | One-shot, precisely timed                                                                                         | State the model cannot know (routing visibility, round numbers, who reads the next submit) — the **only** surface that can bind at an unpredictable moment                                                                                                          |
| Shipping policy block      | `.t3code/ship.json` → system prompt                                                                                                                                                                            | System prompt                                                                     | Ambient                                                                                                           | Project-level authority boundaries                                                                                                                                                                                                                                  |

Two consequences fall straight out of the map:

- **Price ambient text on two axes: per-turn weight and aggregate population.**
  A resident tool's description reaches every thread of every role that keeps
  the tool resident (the largest population), and under Loom's preamble it is
  the only text a tool has, since pi renders no rules section; a role overlay
  bullet reaches only threads of that role — a smaller population, but the
  overlay is typically the _bulkiest_ per-thread block, so its per-turn
  dilution cost is highest. The two axes argue in the same direction for
  different reasons: a sentence in a resident description must justify its
  reach, an overlay bullet must justify its weight. The bar for an overlay
  bullet is "binds unconditionally for this role", not "true about this role".
- **Control-plane notices are the only just-in-time surface.** A rule that
  binds at a moment the author cannot predict (e.g. "your next submit routes
  to the reviewer, not to done" — true only mid-rework-round) belongs in the
  resume message that creates that moment, never in ambient text hedged with
  "when you are in a rework round…".

## Role overlay principles

1. **Identity first, doctrine in salience order.** The first body line is the
   role's identity sentence (it is also harvested by `listRoleOverlays` as the
   catalogue summary — keep it self-contained). After that, order bullets by
   load-bearing weight, not by the order incidents accreted them. A
   conditional format rule above the role's core judgement doctrine is the
   budget-inversion smell from the tool-def checklist, on a costlier surface.

2. **Unconditional doctrine only; conditional protocol goes to a skill.** If a
   bullet begins (or honestly should begin) with "when your brief asks…",
   "when you are inside a gate…", "from round 2…", it is conditional protocol
   masquerading as doctrine. Move the body to a skill and leave a two-line
   trigger in the overlay: the condition, and the instruction to read the
   skill **before** the first action the protocol governs. The `ship` skill is
   the pattern: the built-in `roles/shipper.md` carries the authority boundary
   (unconditional), loom's `.t3code/roles/shipper.md` names the procedure, and
   the skill carries it (read at shipping time).

3. **Never demote a terminal contract.** Anything that must hold even if the
   model never opens the skill — the submit-outcome contract, "never set your
   own outcome", an authority boundary like human-only merge — must live on a
   surface that is guaranteed present: the overlay, the tool def, or the
   control-plane message that creates the moment. The test: _what happens on
   the turn where the model skipped the skill?_ If the answer is a silently
   wrong routing decision rather than a degraded artefact, it cannot live
   only in the skill.

4. **Own or reference across surfaces — the tool-def rule, extended.** The
   overlay, the kickoff frame, and the tool defs are separately edited files
   that describe the same contracts. A paraphrase in the overlay of what
   `mcp__t3-code__workstream_submit`'s description already says is drift waiting to happen:
   three surfaces asserting "never set your own outcome at completion" in
   different words means a semantics change must land in all three or they
   silently diverge. The overlay should carry only what is _role-specific_
   about a shared contract (e.g. which outcome tokens this role uses and what
   each means _for its judgement_), and reference the tool for the mechanics.

5. **State deliberate asymmetries.** When a role's rules deliberately press
   harder on one failure tail (e.g. six rules against reviewer over-flagging,
   one against rubber-stamping — correct for a prototype posture), say so in
   one line. An unstated asymmetry reads as accident, and the next editor
   "balances" it back. This is the both-tails rule from tool-def authoring
   applied at file scope: guard both tails, and when you intentionally don't,
   write down why.

6. **Shared fragments are a drift surface.** The boilerplate every role
   carries (task-tree contribution, self-rename, full-path citation, the
   submit closing bullet) is copy-pasted per file. Until a shared-fragment
   mechanism exists, treat these as one logical text: any edit to a shared
   bullet lands on every role file that carries it, in the same change —
   exactly the tool-def rule for shared parameters.

7. **Built-in doctrine, project additions.** The built-in roles ship with the
   server (`roles/*.md` in the loom release, located from `roleOverlay.ts`'s
   own module path) and reach every project. A project adds only what is
   genuinely its own in `.t3code/roles/<role>.md`, found by walking up from
   the thread's working directory to the repo top level; the file's body is
   **appended** to the built-in's, its `tools:`/`toolsets:` replace the
   built-in's when declared, its `skills:` union with them. A role that
   declares no `tools:` anywhere (a project-only role, a free-text role with
   no file) takes the orchestrator's whole profile. Consequences for
   authors:
   - A built-in bullet is read by every project, so it must be true
     everywhere: name the generic rule and the generic boundary set, never a
     repo's commands, layout or named exceptions. Those go in that repo's
     `.t3code/roles/` file (loom's own live there too — editing `roles/` in a
     loom worktree changes nothing for that worktree's threads; it changes
     the next release).
   - An overlay bullet _sharpens_ the built-in that precedes it — adds a
     boundary, names an exception, sets a stricter bar. If it has to negate a
     built-in sentence, change the built-in. If it restates one, delete it.
   - Posture that is Carl-wide and role-neutral (optimise the end state,
     tests are rare, no backwards compatibility) belongs in
     `~/.pi/agent/AGENTS.md`, which every thread already reads; the role
     file carries only the role-scoped application of it.

8. **Capabilities are announced by derivation, not prose.** A tool family
   loom provides is announced by the deferred capabilities line (a
   `CAPABILITIES` entry) and, at the moment of substitution, the command and
   search guards; never by a role bullet or an addendum sentence, which name
   only the family their author was thinking of and go stale when the next
   one lands.

9. **The overlay loses to the assignment.** Work-model precedence means a
   doer-framed brief can override role framing (the `mcp__t3-code__goal_handoff` incident).
   An overlay cannot defend against a mis-framed kickoff; do not add
   overlay text to fight upstream surfaces — fix the surface that authors the
   brief (the spawn/handoff tool def).

## Skill principles

1. **The header is the whole ambient budget.** `name` + `description` are what
   every turn sees; they must carry the complete trigger (when to open it) and
   nothing else. A skill whose description under-triggers is dead weight; one
   whose body leaks into its description is paying ambient cost for on-demand
   content.

2. **Bodies are procedures, not identity.** A skill body may assume it is
   being read at the moment it applies. It can therefore be imperative,
   stepwise, and long — the properties that make text wrong for an overlay
   make it right for a skill body.

3. **Skills compose across roles.** A protocol shared by both sides of an
   interaction (e.g. a review gate's reviewer and coder legs) can live in one
   skill with per-role sections, keeping the two sides' contracts from
   drifting apart — or in sibling skills if the trigger conditions differ.
   Either way the pairing is explicit, not incidental.

## Audit checklist (role files)

- Conditional protocol ("when…", "from round N…", "if your brief…") living
  ambiently in the overlay instead of a skill.
- Terminal contract living _only_ in a skill body.
- Overlay paraphrasing a tool def or the kickoff frame instead of referencing
  it.
- Salience inversion: cosmetic/conditional rules above core doctrine.
- Multi-rule mega-bullets (one bold header, five load-bearing rules inside).
- Unstated asymmetry between failure tails.
- Shared boilerplate edited in one role file but not its siblings.
- A role variant (e.g. the ungated integration reviewer) paying ambient cost
  for another variant's protocol.
- First body line unusable as the catalogue summary.
- A rule premised on state the thread never receives (e.g. "if your scope has
  sharpened beyond your spawn title" — the kickoff never tells a child its
  title). Check the surfaces the thread actually gets before writing a
  condition on one.
- A capability re-advertised in the overlay when its own tool def already
  carries the trigger at selection time (the tool description is the cheaper,
  always-in-sync surface).

## Validation

Same evidence bar as tool defs: corpus mining (real reviewer/coder transcripts
— did the rule bind at the moment it was needed?) and generative probing (give
a fresh model the assembled surfaces plus a scenario; judge what it does).
For a skill demotion specifically, probe the skipped-skill case: run the
scenario with the skill body withheld and verify the failure is degraded
quality, never a wrong terminal/routing action.

## Provenance

Distilled from the 2026-07-29 review of `roles/reviewer.md`: gate protocol
(~half the file) was ambient for every reviewer including the designed ungated
integration-reviewer case; the submit contract was paraphrased across three
surfaces; salience order was accretion order; and the deliberate
anti-over-flagging asymmetry was unstated. The tool-def decision-moment model
(from the `mcp__t3-code__goal_handoff` incident) generalised cleanly and is extended here
rather than duplicated.
