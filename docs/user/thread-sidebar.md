# Working with threads

## Start a thread

Choose **New thread** and a project. On web or desktop, Shift-click to use the current project. Mobile reuses the last project unless you turn off **Settings → General → Use last project**.

Threads in one checkout share files and a branch. Choose **New worktree** for isolation, or **New thread in this worktree** in the branch toolbar to share one. On web and desktop, Shift-click several models in a new Git thread to give each the same prompt in its own worktree.

Press `Cmd/Ctrl+Enter` to send and open another draft or, from an idle thread, advance to the next thread. Add Shift if that's already your send shortcut.

### Start without a project

Pick **No project** (`mod+alt+n` on web or desktop). **Turn into project** keeps the scratch folder in place. Use [Git actions](./source-control.md#show-git-actions) → **Initialize Git** for version control. Deleting the thread leaves its folder under `~/.t3/scratch`. Scratch threads aren't available inside a Git-managed T3 data directory.

## Move or repair a thread

Choose **Move to project…** on an idle thread. The conversation, its side chats and [subagents](./subagents.md), and its link follow you. Files stay behind. A side chat or subagent that is still working, or a subagent with its own worktree, blocks the move. [Moving between machines](./remote-access.md#continue-a-thread-on-another-machine) can transfer files too.

For a missing workspace, restore it and choose **Check again**, **Choose folder** for a worktree, or **Continue without project** for an empty folder. **Change project folder** affects every thread using that project folder.

## Find and organize work

- Search by title, branch, PR, project or message with `Cmd/Ctrl+K` or mobile thread search. Quote an exact phrase. Missing results? On web or desktop check **Projects → All environments** beside Search. Drag the left window edge to restore a hidden sidebar.
- **Copy reference** prefers the PR. Use **Copy link** (**Copy thread** on mobile) for the conversation or **Copy other → Thread ID** for scripts.
- Pin or drag threads to reorder them. On mobile use **Arrange threads**. **Settings → General → Working section** moves busy threads out of Active until they finish or need you. **Boring sidebar (group by project)** disables this and manual thread ordering.
- Enable **Settings → Labs → Thread groups** on each machine. From the thread menu choose **Add to group**, **Move to group** or **Remove from group** (long-press → **More** on mobile). Use the group menu to start a thread, edit or ungroup. Reopen a settled member to find a fully settled group. Joining an entirely snoozed group can snooze the new member too.

### What search reads

Search threads from the command palette (`Cmd/Ctrl+K` on web and desktop, and
on an iPad with a keyboard), from the search box at the top of the sidebar, or
from the thread list search on mobile. Threads match by title, branch, pull
request, or project as you type. Threads you open often or recently rank
higher, and for three weeks the thread you last picked for a query ranks higher
when you type that query again. Threads whose text holds all your words, or
means something close to them, appear below, under **In messages** in the
palette. Any query of two or more characters searches messages, so `CI` works;
a word of one or two letters matches only whole words.
<!-- loom: thread-content search -->

With nothing switched on, search reads a top-level thread's own messages and
final answers, its purpose and goal, and the reports of every sub-thread. It
leaves out archived threads and sub-threads as results. An excerpt says where
the words were found, for example "Report:" with "Sub-thread: Review" beneath
it. Choosing a row opens the thread at the matching message; choosing a
"Report:" row opens the sub-thread that wrote the report, with the report
beside it on web and desktop.

Switches under the search box widen or narrow what it reads:

- **Sub-threads** also reads sub-threads' own titles, briefs, and messages, and
  lists each matching sub-thread under its top-level thread, up to three per
  thread. Choosing one opens that sub-thread, at the matching message when
  there is one. **+N more sub-threads** shows the rest of that thread's
  matches in place.
- **Archived** brings archived threads back into the results, marked
  **Archived**. Opening one shows it without unarchiving it; **Unarchive**
  under the conversation brings it back.
- **Project.** In the palette, a chip named after the current project (the
  open thread's, or the one you are starting a new thread in) limits every
  result to that project. In the sidebar and on mobile, the thread list's
  project picker does the same for any project, and you get a full list from
  that project.

Clearing or closing the search turns every switch off, so a switch you forgot
never hides results from a later search. The sidebar's and mobile's project
picker keeps its choice, as it does for the thread list.

## Settle, snooze, and archive

Use the thread menu. On web and desktop, `mod+z` undoes a change while the notice is visible.

- **Snooze** until a preset time, **Custom…** or **Indefinitely**. Work continues. Input requests, errors and messages can wake it early. Expand **Snoozed** in the sidebar and choose **Wake thread**. Edit presets in **Settings → Threads → Snooze options**.
- **Settle** keeps the thread searchable. Reopen from **Settled** or send a message. Idle terminals close and [settle actions](./t3-json.md) can run. Check [worktree cleanup](./project-settings.md#storage-cleanup) before leaving uncommitted work.
- **Archive** removes it from search and blocks messages, including scheduled tasks. Restore in **Settings → Archive**.

On web and desktop, drag from **Settle**, **Un-settle** or **Wake** across several rows. Press `Esc` to cancel.

![Dragging down from one thread's Settle button selects the threads below it; releasing settles all of them and the Settled count goes up](./images/drag-to-settle.webp)

### Steps left for you

<!-- loom: Left for you -->

When an agent marks its work finished but one step is left that only you can take, such as a command that needs your password or a button on a device, the step goes on one list. The thread can then settle without the step getting lost. On web and desktop, open **Left for you** from the bottom of the sidebar, which shows how many steps are open, or from the command palette.

The list holds the steps from every project and every machine you are connected to. Tick a step off when you have done it, or choose **Dismiss** if you will not. No agent is told either way. **Put back** under **Done and dismissed** reopens a step. A step stays on the list when its thread is settled or archived, and goes when the thread is deleted.

## Link a pull request

Open PRs matching the branch link automatically. Right-click a PR link on web or desktop to link or unlink it. By default, seven idle days or a merged or closed PR can settle a thread. Other open linked PRs prevent PR-based settlement. Active work and pending input block automatic settlement. <!-- loom: finished threads, open questions --> A thread whose agent marked its work finished settles once you have opened it after its last reply, unless its PR is still open. A question the agent is not waiting on does not block settlement.

Change the rules in **Settings → Threads** or choose the thread title → **Auto-settle behavior → Never**. See [PR watching](./source-control.md#linked-pull-requests-and-watching).

## Resume after a usage limit

Choose **Resume** in an empty composer after reset. If the provider gives a reset time, choose **Resume at reset** or **Snooze until reset**. Set defaults in **Settings → Threads**. Choose **Cancel auto-resume** to stop retries.

- **Delegated work** can wait up to five minutes for a known quota reset. For longer waits, the parent receives the limit and reset time. Settling or archiving the parent prevents automatic retries of its local subagents. A **Resume at reset** choice on the child still applies. Cancel a task you’ve replaced so it stays stopped.
- **Workflow steps** follow the workflow’s retry policy. You can still choose **Resume at reset** on a specific step.

## Side chats

On web or desktop send `/side <question>` or `/btw <question>`, or select reply text and choose **Ask in side chat**. The side chat shares the parent's folder, permissions and starting context. Find it under **Side chats** in thread details or above the mobile composer. Choose **Add to chat** to bring back results. Deleting or archiving the parent also affects its side chats.

![The right panel, highlighted, open beside a thread. Its + button opens a new tab: Browser, Terminal, Files, Diff, Pull request, Linked items, Device, or Side chat](./images/right-panel.webp)

Side chats and [subagents](./subagents.md) open beside the thread. Cmd/Ctrl-click to open in the main view. Change the default in **Settings → Chat**. For a separate desktop window enable **Settings → Labs → Thread pop-out windows** and choose **Pop out into window** from the thread menu.
