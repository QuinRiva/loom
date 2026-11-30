## Follow-ups: what pull 17 leaves for after the merge

The reader is the post-deploy session ("After the merge" in [`../README.md`](../README.md)), which starts cold on `main` and gives every row an outcome, and after it Carl, through the document that session writes. S0's own follow-ups are in §8.3 ([`08-pre-rulings.md`](08-pre-rulings.md)); the post-deploy session gives each of those an outcome too. Every later session that leaves something appends a row here.

Each row says what the item is, in words a reader outside the pull can follow, where it came from and what it needs: a check after the deploy, Carl's call, or agent work. The rows are in that order. Words in quotation marks attributed to Carl are his, as a source quotes them; everything else is the finding of the session named in "From", not his view.

Not here: work the pull does before it ships, and what `deploy.md` says happens at and after the switch (the post-deploy session reads that from the file itself).

| # | What it is | From | Needs |
| --- | --- | --- | --- |
| 1 | **Loom's sidebar pills as their own items in upstream's row editor.** Today the sub-thread rollup and goal task count ride with the Provider item in Settings → Appearance → Sidebar thread rows, so they move and hide with the provider icons. Carl asked whether, designed from scratch, they would be their own items; the answer was yes, done once upstream's editor (two days old at the merge) settles | Carl's rulings (DL-2726) | Agent work, after a pull or two; Carl may drop it |
| 2 | **Rehoming Loom's workstreams onto upstream's durable workflows.** Carl: "So a lot of how loom works, is solving the same underlying problem that durable workflows solves, so we should probably consider rehoming loom's implementation to durable workflows". The open question: can a workstream run as a workflow run that grows while agents work, and how much of Loom's recovery machinery (redrive, error resume, reroute, holds) would that delete | Carl's rulings (DL-2727) | A research investigation of its own, outside the pull; the orchestrator asked Carl when to start it |
| 3 | **Whether Delete should also clear Loom's own records of a deleted thread.** Upstream's Delete now erases a thread's conversation, but Loom's own tables (workstream records, thread history, consults, peer messages, review snapshots) and child reports on disk stay. The rulings document asked Carl whether Delete should reach those too; he had not answered when the pull's work went on | Carl's rulings (DL-2720) | Carl's call |
