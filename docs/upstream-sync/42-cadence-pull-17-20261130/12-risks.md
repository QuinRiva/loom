## 12. Risks

| Risk | Owner | Mitigation |
| --- | --- | --- |
| An edit outside the conflict markers is missed: the file compiles or merged silently, so nothing points at it (about 25 this pull) | S1 lanes and lead, Gate 1 | §7.3 lists every one with its owner; Gate 1's checklist (`unmarked`) and §7.5 read them; typecheck in S2 catches the ones that do not compile, not the ones that do (`CheckpointService.ts`, `FilePreviewPanel.tsx` hunk 10, `AGENTS.md`) |
| `CheckpointService.ts` taken verbatim brings other threads' edits back into a Loom run's summary (P3-17), with no compile error | S1 server lane, Gate 1, S2a | §6.15; Gate 1 reads it; `apps/server/src/loom/baseline.test.ts` |
| The file-preview scroll memory silently stops for read-only files (`FilePreviewPanel.tsx` hunk 10) | S1 client lane, S4 | B.7's selector; S4's scroll journey is the only proof |
| Children's settlement ships as merged and a failed child is settled before its automatic resume | S2a | §8.1's first row; S2a waits on it; the recommendation is the guard; the post-deploy session reads the first sweep's count |
| `AGENTS.md` takes upstream's merged lines and agents read "do not run repo-wide checks unless asked" | S1 lead, Gate 1 | B.2 resolves to `HEAD` plus five paths; the gate is `git diff HEAD -- AGENTS.md` |
| `WorkflowToolkit` left unclassified | S2a | `families.test.ts` fails until it is classified, so it cannot ship silently; the server hides `t3_workflow` from threads in any case |
| Three writers on one uncommitted merge: a tree-writing git command, or two threads in one file | S1 lead | §7.2: only the lead writes the index; zones are disjoint by file; lanes copy finished files to `.artifacts/pull17-s1/resolved/`; `git checkout -m -- <path>` re-creates a lost file's markers; the sequenced order is the fallback |
| The root disk fills. `/` was 92 to 93 % used with 111 to 127 GB free on 30 Nov; other threads' worktrees and installs move it. S1's `vp i` adds package versions to the shared pnpm store on `/`; S3 deletes and re-installs every `node_modules` and builds | S1 lead, S3 | `df -h / /mnt/fast` before each install; **stop and tell the orchestrator if `/` has under 15 GB free** (clearing other threads' worktrees is Carl's call). S3's dev slices go under `/mnt/fast/pull17/` (85 GB free) and are deleted at the end. Nobody runs `pnpm store prune` |
| The protocol-4 launcher first starts unattended at some later restart, carrying pull 16's and this pull's launcher changes | Carl (§8.1), deploy | The recommended watched restart before the deploy; `deploy.md` item 1 says how to read which launcher runs (not `loom-deploy status`) |
| A launcher change breaks Loom's runner or adopt | S3 | `launcherSeam.test.ts` at protocol 4 |
| The phone's full native rebuild fails on the new modules | deploy | `build.log` and the post-build checks; the old APK keeps working against the new server |
| A pi-shaped regression after the deploy is the pi 1.6.1 bump (#629) riding along, not upstream | deploy, post-deploy | §8.1's deploy-order row; `back` lands on pi 1.5.1 if it rode |
| The deleted-thread purge removes content Carl wanted: the 97 already deleted (33 Loom workstream threads), and from then on every child of a deleted root (Loom's cascade delete) | Carl (§8.1 deleted-history row), deploy | The §8.1 row; the recommended read-only snapshot of the 97 before the deploy (`deploy.md` item 7); Archive stays reversible; `back` restores the pre-switch copy at the cost of everything since the switch |
| `origin/main` moves before or during S1 | S1 lead, orchestrator | Before opening: merge it in first. After: hold; a catch-up merge after S1's commit and before S3 (DL-2430's precedent) |
| Upstream moves about 300 commits a day | orchestrator | Hold the pin; no scope added; follow-ups stay follow-ups |
| A §8.1 row is ruled differently after the session that depends on it | orchestrator | Each row prices its reversal; none touches an S1 hunk |
