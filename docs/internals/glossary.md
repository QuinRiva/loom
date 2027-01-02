# Loom glossary

Loom's own terms. T3 Code's shared vocabulary (environment, project, thread, turn, command, event, projection, checkpoint) is in the opening paragraph and "How it works" of [AGENTS.md](../../AGENTS.md).

<!-- loom: side threads -->

## Loom side threads

| Term         | Meaning                                                                                                                                                                                                                                                                                                                                                |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Side thread  | A thread that lives on another thread's context beside the workstream graph: a root that is never a parent, so no control-plane reader reaches it. Today a query thread or a `/handoff` drafter (`SIDE_THREAD_ROLES`); the class decides only where it is shown.                                                                                       |
| Anchor       | The thread a side thread hangs from in every presentation (sidebar, graph, thread tabs): the thread it was forked from.                                                                                                                                                                                                                                |
| Query thread | A read-only fork of an author, role `document-query`, that answers questions so the author spends no turn. Its subject is whichever sidecar field is set: `documentQuery` (one revision of a document the author signed) or `codeQuery` (lines the author committed, asked from the author card). Promote leaves one comment in the author's composer. |

<!-- loom: diff author query -->

## Loom diff authorship

| Term             | Meaning                                                                                                                                                                                                                                     |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reviewing thread | The thread whose comparison a review uses. Open thread on the author card makes the author thread follow it (`reviewFollowStore`): its Diff panel and its Files comparison read and write the reviewing thread's diff state, never its own. |

<!-- loom: deploys -->

## Loom deploys

How it is operated: [`deploy/README.md`](../../deploy/README.md).

| Term              | Meaning                                                                                                                                                                                                                                                                            |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Release           | A built copy of Loom at one commit: a folder under `~/loom-releases/releases/`, named by time and commit (`20261117-031412-07b600c`).                                                                                                                                              |
| Version           | The number upstream's launcher knows a release by, `100.<UTC date>.<n>`, stamped in when the release is built.                                                                                                                                                                     |
| Launcher          | Upstream's process that the `loom-cockpit` service starts and that outlives each server (`apps/server/src/serviceLauncher.ts`, unchanged). On a switch it stops the server, copies the database, starts the new release, and accepts it or puts the old release and database back. |
| Release runner    | Loom's program inside each release that the launcher starts as that release (`apps/server/src/loom/deploy/runner.ts`). It starts the real server as its child and passes messages between the two.                                                                                 |
| `loom-deploy`     | The command that deploys Loom, from the command line, the Deploy row in Settings or Slack. It runs its engine in its own transient unit, so a restarting Loom cannot kill a deploy half way.                                                                                       |
| Trial start       | The check before the switch: the new release started on a slice of the live database and the real settings, on a spare port, while Loom keeps running. Upstream's "trial" means the period after the switch, which Loom calls probation.                                           |
| Watch             | The five minutes after a new release starts answering. Loom failing its own check in that time puts the old release and database back.                                                                                                                                             |
| Kept copy         | The launcher's database copy from before a switch, kept by Loom after the launcher deletes its own. What `loom-deploy back` restores.                                                                                                                                              |
| No-return deploy  | A deploy run with `--no-return`: nothing puts the old release back by itself, and a release that then fails is **held** in place for a fix.                                                                                                                                        |
| Deploy status     | `deploy-status.json` in the state dir: the stage of the current or last deploy. `loom-deploy` and the runner write it; the server pushes it to every client.                                                                                                                       |
| Deploy notice     | What a deploy changed, or the fact that it was put back: `deploy-notice.json` in the state dir, written by the release runner before it starts a server, read at startup and sent to each browser once as the "Loom updated" or "Loom rolled back" toast. Not a Slack milestone.   |
| Noticeable change | A PR in a deploy notice whose effect a Loom user could see or feel; the rest are behind the scenes.                                                                                                                                                                                |
| Stored APK        | A phone app APK the server keeps, with the commit it was built from: at most two, the newest and the one before, under the `mobile` directory of `deploy.json`.                                                                                                                    |
| Matching APK      | The stored APK whose app code equals the running release's: the one the server offers the phone. None while a newer one is building.                                                                                                                                               |
| Build stamp       | The commit an APK was built from, written into it at build time (`extra.loomBuild` in the app's config). The app compares its own with the matching APK's.                                                                                                                         |
