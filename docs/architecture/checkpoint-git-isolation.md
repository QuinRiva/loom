# Why the checkpointer's `git add -A` cannot touch your git state

If you are an agent (or a human) who noticed `git add -A` running in your
worktree that you did not start, and you are worried it is staging your files or
racing your commit: **it is not, and it cannot.** This document is the answer, so
nobody has to re-investigate it. The question has been asked and settled once
already.

## What you are seeing

Loom captures a filesystem checkpoint roughly **twice per turn** — a baseline at
turn start and a snapshot at turn end — to back the per-turn diff view and
revert-to-turn-N. Each capture runs, in your worktree:

```
git read-tree HEAD
git add -A -- .
git write-tree
git commit-tree <tree>
git update-ref refs/t3/checkpoints/<b64url threadId>/{turn,baseline}/<n> <commit>
```

That `add -A` is the alarming-looking line.

## Why it is safe: `GIT_INDEX_FILE`

Every one of those commands runs with `GIT_INDEX_FILE` pointed at a throwaway,
uniquely-named index inside the shared `.git` directory
(`apps/server/src/vcs/GitVcsDriver.ts` — `captureCheckpoint`, see the
`t3-checkpoint-index-<uuid>` path and `commitEnv`). The temp index is deleted in
an `Effect.ensuring` finaliser, and because it is named per capture, even two
simultaneous captures in one worktree cannot contend with each other.

So the `add -A` stages into _that file_, never into `.git/index`. Verified
empirically, not just read:

| Assertion                                                                | Result            |
| ------------------------------------------------------------------------ | ----------------- |
| `.git/index` content and mtime unchanged across a full capture           | unchanged         |
| Partial staging survives (staged `a.txt` only; `b.txt` left untracked)   | survives          |
| `b.txt` still reported `??` by `git status` afterwards                   | yes               |
| …while the checkpoint commit's tree nonetheless contains `b.txt`         | yes               |
| Mid-merge `UU` conflict: `MERGE_HEAD` + all three unmerged stages intact | intact            |
| Any `*.lock` file created under `.git` during a capture                  | none              |
| Capture run _while another process holds `.git/index.lock`_              | succeeds (exit 0) |

Consequences worth stating plainly:

- **Your staging is yours.** `git add <specific files>` followed by a bare
  `git commit` commits exactly what you staged, even if a capture fires in
  between. There is no window in which "everything" is staged.
- **In-progress merges, rebases and cherry-picks are undisturbed** — including
  the `pnpm ship` flow. A capture snapshots the conflict-markered tree into a
  checkpoint object, which is harmless and arguably the correct content for a
  "state of the tree at this moment" snapshot.
- **The checkpointer is neither a contender for nor a victim of
  `.git/index.lock`.** It never takes it, and it succeeds while you hold it.
- **It is not a poller.** `CheckpointReactor` contains no timer; it is driven
  purely by turn-start/turn-end events.

## If you _did_ hit an `index.lock` failure

The checkpointer is not the culprit. `fatal: Unable to create '…/index.lock':
File exists.` (exit 128) comes from a real-index writer: the agent's own git in
the same worktree, or the commit-panel UI action, which deliberately stages
everything but only when a user clicks it. A third holder is momentary: a git
status read refreshes a private copy of the index and, if it changed, takes
`index.lock` for the instant it renames the copy into place.

Nothing commits _your staging_ automatically: checkpoint captures are
`commit-tree` objects that no branch points at, so an unexplained commit on your
branch came from another thread sharing the worktree (or a user action), not
from the checkpointer.

## Review snapshots (`refs/t3/loom-review/…`)

Loom also snapshots a thread's worktree each time a human message lands, for
"what changed since your message" (`apps/server/src/loom/review/`). The repo and
any git repository nested inside the worktree go through the same
`captureCheckpoint` above, run with the nested repo as cwd, so a nested repo gets
hidden refs and objects in its own store and nothing else: never its index, its
branches or its `index.lock`. An artefact folder is captured only when declared
in `.t3code/review.json` (there is no default: ignored folders hold private
data); it is gitignored, so it is `git add -f -A`'d into a persistent private
index under the worktree's own git dir (`loom-review-<source>.index`), never
`.git/index`. The refs live in their own namespace,
`refs/t3/loom-review/<thread>/<source>/<message>` plus one `…/live` per source,
which Restore, rollback and the turn diffs never read or delete; the review
snapshot service deletes them itself (per-thread cap, archive, deletion, and a
sweep 14 days after a thread goes quiet).

## The one checkpoint path that does mutate your worktree

**Revert** (`restoreCheckpoint`: `git restore --worktree --staged`, `git clean
-fd`, `git reset`) genuinely rewrites the worktree and index — but it is an
explicit user action, and `CheckpointReactor` refuses it outright when any other
live thread shares the worktree, precisely because it would destroy their
uncommitted work.

Revert is also the only path that deletes checkpoint refs. Because deleting a
**packed** ref needs `packed-refs.lock`, that deletion can lose a race with
another git process; a surviving stale baseline ref would win the once-per-turn
capture check at the next turn start and anchor the next diff to a pre-revert
tree. The deletion is therefore a single atomic batched `git update-ref --stdin`
transaction with a bounded retry, and it fails loudly (surfacing a revert-failure
activity) rather than silently leaving stale refs behind.
