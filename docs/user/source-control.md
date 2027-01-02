# Git, diffs and pull requests

## Connect an account

Install Git and sign in on the machine running your agents. Enable the host in **Settings → Source control & issues** and choose **Rescan**. Git clone, fetch and push need their own SSH or HTTPS credentials.

| Host            | Sign in                                                                                                                                                          |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GitHub          | [`gh`](https://cli.github.com/) 2.81.0+ → `gh auth login`, a saved token or `GH_TOKEN`. For Enterprise use `--hostname` or `GH_ENTERPRISE_TOKEN` and `GH_HOST`.  |
| GitLab          | [`glab auth login`](https://gitlab.com/gitlab-org/cli)                                                                                                           |
| Forgejo / Gitea | `fj --host https://your-server auth add-token` or `gt auth login --host https://your-server` (gt 2.0+, including subpaths). Use full URLs with multiple servers. |
| Bitbucket       | [Cloud token](#bitbucket-tokens) or [Data Center](#bitbucket-data-center)                                                                                        |
| Azure DevOps    | `az extension add --name azure-devops` then `az login`                                                                                                           |
| GitCafe         | Saved token, `CAFE_TOKEN` and `CAFE_HOST`, or `cafe auth login --host https://git.cafe/api`                                                                      |
| Cursor Origin   | `origin auth login` then `origin auth setup-git` if push prompts                                                                                                 |
| TanStack Source | Saved token, `SRC_TOKEN` or `src auth login --web`                                                                                                               |

### Several GitHub accounts

Update all clients first. On web or desktop select a `gh` account per owner in **Source control & issues → GitHub** or per repository in project **Source control**. Saved tokens and `GH_TOKEN` override these choices. Otherwise T3 tries repository, owner, host, then active `gh` login.

Restart agent sessions after switching and verify the account before writing. Explicit provider credentials, external OpenCode, Copilot and Enterprise Server can use different logins. See [Copilot](./providers-copilot.md).

### Bitbucket tokens

In **Source control & issues → Bitbucket Cloud**, prefer a repository, project or workspace access token. Grant repository and PR read/write, pipeline read for logs or write for reruns. Publishing requires a workspace token with `repository:admin`.

For account-wide access, clear **Access token** first and use your Atlassian email and **Create an API token**. Review the preselected permissions and expiry. Server equivalents are `T3CODE_BITBUCKET_ACCESS_TOKEN` or `T3CODE_BITBUCKET_EMAIL` and `T3CODE_BITBUCKET_API_TOKEN`.

### Bitbucket Data Center

For version 8+, save the server's web URL including any subpath and a repository-write token from **Manage account → HTTP access tokens**. Use `PROJECT/repository` or `~user/repository`. Creating repositories needs project admin access.

## Show Git actions

On web and desktop enable **Settings → Appearance → Thread details → Git actions**. Canceling a push leaves completed commits and any accepted push in place.

## Start, clone, or publish a project

Choose **Add Project** to select a host or paste a Git URL. **New project** initializes a repository under `~/.t3/projects`. For a local repo without a remote, **Git actions → Publish Repository** adds `origin` and pushes your commits.

## Review turn changes

On web or desktop open **Diff** in the right panel. In the source picker choose **Latest turn** or **Turn** and a number. Select lines and leave comments, then send the collected feedback from the composer. These comments go to the agent.

- **Uncommitted** shows working changes. **Changes** compares against the base branch. **Commits** lists up to 100 recent local commits. Use the repository picker for [multi-repo projects](./multi-repo-projects.md).
- Search loaded files with `Cmd/Ctrl+F`. Change layout, colors or whitespace handling in **Settings → Diffs & pull requests**.
- Open workspace files from the diff or chat. Edits save automatically and require `filesystem:write` remotely. Outside files are read-only. Use **Open in panel** to keep a file beside chat.

The Turn list offers only turns that changed a file. <!-- loom: change review -->

<!-- loom: stacked branch base -->

With the comparison target on **Automatic**, **Changes** compares the branch with the one it was
cut from: the base T3 Code recorded when it made the branch, else an upstream with a different
name (as `git checkout -b my-pr origin/earlier-pr` sets), else the default branch. A branch cut
from another pull request's branch therefore shows only its own changes. The target names the base
in use.

## Review since your last message

<!-- loom: change review (plans/change-review) -->

When agents work for you in a shared worktree, such as an orchestrator and its coders, no single
turn holds what changed after you spoke. Choose **Since your message** in the Diff panel's scope
menu to see everything that changed in the worktree since your latest message on this thread,
whoever made the change. **Earlier** steps back through the spans between your previous messages;
it lists only messages after which something changed, and each entry can jump to that message in
the chat. A reply relayed from Slack counts as a message and shows its sender's name.

The review covers repositories nested inside the worktree. A git-ignored folder, such as
`.artifacts/`, is included only when you list it in `.t3code/review.json`:
`{"sources": [{"path": ".artifacts", "kind": "artifact_path"}]}`. Loom keeps copies of a listed
folder's files (up to 5 MB each) in the repository's git data, so list only folders that hold no
private data. Use **Sources** in the same menu to switch between **Repo code** and **Everything**;
the choice is remembered on this device. The view refreshes when you open it, when you refresh it,
and whenever a thread working in the same worktree finishes.

## See which thread wrote each change

<!-- loom: diff author query (plans/diff-author-query) -->

In the Diff panel's **Changes** view, and in **Since your message** up to now, each block of
changed lines shows the thread that wrote it: a coloured edge on its lines and, above the block,
the thread's name and the commit. A row under the toolbar lists those threads; choose one to narrow
the diff to its files and dim everyone else's lines, and choose it again to clear it. A commit made
outside a Loom thread shows its git author instead, lines not yet committed show as uncommitted,
and a block that only removes lines shows no author. The authors button in the toolbar (**Hide who
wrote each change**) turns this off; the choice is remembered on this device.

Select lines to see who wrote them: a card names the thread, its commit and the commit's message,
and, where a later thread rewrote those lines, the thread that wrote them before. **Open thread**
takes you to that thread at the turn that made the commit, so you can ask it there; its Diff panel
shows the diff you were reviewing, on the same file and lines, and any change you make to it there
is kept when you return. **Back to review** in the thread's header returns you to the thread you
were reviewing in. To see the thread's own diff instead, close the "The diff from…" line at the top
of its Diff panel. **Comment** on the card leaves a line comment as before.

A changed file opened whole from the Files tree shows the same: its changed lines carry their
thread's colour, a row above the file names the threads that wrote them, and selecting lines opens
the same card. There, **Open thread** opens that file beside the thread, on the same comparison and
lines. Authors show under **Changes (branch)** and **Since your message**, not under
**Uncommitted** or an **Earlier** message.

<!-- loom: code query (plans/code-query) -->

To ask why lines are the way they are without spending a turn of the thread that wrote them, press
**Query author** on its row of the card and type your question. A read-only copy of that thread
answers in the main window, from its own conversation, with the file or diff you were reviewing
still beside it. It can read files and the git history and consult the thread it copies, but it
cannot change anything. The copy answers on the model the thread ran on, so the first question to
a thread that finished a while ago costs a full read of its conversation. Further questions to the
same thread land in the same copy until that thread runs another turn; the next question then
starts a fresh copy, and the earlier copy's marks go.

Query author is offered on any line a thread on this branch wrote, whichever comparison is
showing, so under **Since your message** you can still ask about lines changed before your
message. On lines no thread on this branch wrote, the card offers the threads that changed the
file instead: their copy answers about code it did not write, from what it knew of the file.

Lines you asked about carry a **?** beside their line numbers, in the whole file and in the Diff
panel, while the commits you asked about still own them; on lines the branch did not write, while
they still read as they did and no thread on the branch has rewritten them. Select them and the
card lists each question with **Open answer**. **Back to review** returns you to the thread you
were reviewing in.
When an answer settles something the thread should change, press **Promote to author** under it:
a comment on those lines waits in that thread's composer for you to send, edit or delete. This
needs a thread backed by Pi.

## Review changes from the Files tree

<!-- loom: change review (plans/change-review) -->

The Files tree marks every file that changed under the comparison the Diff panel uses, and each
folder shows how many changed files it holds. Pick the comparison from the chip above the tree:
**Changes (branch)**, **Uncommitted**, **Since your message** or an **Earlier** message. Choosing
one moves the Diff panel too. **Changed only** narrows the tree to the changed files; turn it off
to browse everything again. Clear **Show change marks** in the chip's menu to use the tree as a
plain browser.

Opening a changed file shows the whole file side by side, opened at its first change, so the code
around each change is in view. Switch between side by side and unified in the file's header. Click
any text on the right-hand side to type into the file there; it saves as you type, as in the
editor. Press Escape or click elsewhere to finish, and the comparison shows your wording against
the original. Typing is off in an **Earlier** comparison and in a very large file. **Edit** opens
the editor at the line you were reading, and **Show changes** returns to the comparison at the
editor's line. Documents
that render (Markdown, MDX, HTML and tables) open rendered instead, with **Show changes** in the
header and **Rendered** to go back. A very large
file opens on its changed lines, with **Show whole file** one click away. In the Diff panel,
**Open whole file** on any file opens it the same way.

## Create, review, and merge pull requests

Use **Git actions** to commit, push and open a PR. In **Pull requests**, draft comments stay local until submitted. **Load new commits** before submitting or merging if the branch changed. On mobile choose **Work on PR** to start a worktree on that branch.

- Enable **Settings → Source control & issues → Review guides**, then **Guide → Write guide** for a Claude, Codex or Grok Build walkthrough. Use **Rewrite guide** after pushes.
- To route PRs through another machine signed into the same account, enable **Settings → Environments → Pull request sharing** (**Pull request routing** on mobile) on both. Grant **Read and act** only to machines you control.

## Linked pull requests and watching

Manage PRs in **Linked items**. Ask the parent agent to watch a PR or toggle the eye in thread details. Required checks passing, failures, approval requests, reviews, comments, conflicts and merge or closure can wake the agent. Toggle off to stop watching without stopping the thread.

Watching also ends on merge, close, Stop, settlement, archive, ten consecutive comment-only wakes or eight consecutive read failures. Unsupported hosts can save links without tracking status.

<!-- loom: upstream PR tools withheld (DL-2418) --> Loom's agents do not get T3 Code's pull request tools: they work pull requests with the `gh` command line under your sign-in, and their own tools link, unlink and watch a thread's pull requests. <!-- loom: DL-471 --> A Loom workstream thread watches its own pull request.

## GitHub stacks

**Merge stack** includes every open layer below the selected PR. **Rebase stack** rewrites remote branches bottom-up and can restart checks. It leaves your checkout alone.

## Issues

Choose **Open issues** in the command palette and **Link to this thread** to track one. Remote writes require `source-control:write`. In **Settings → Source control & issues** connect:

- **Linear** with an API key and project teams. New issues default to the first team. Full URLs can reach other issues your account can access.
- **Jira Cloud** with site, email and [API token](https://id.atlassian.com/manage-profile/security/api-tokens), then bind projects. Service Management comments default to **Internal note**. Choose **Reply to customer** for a public reply.

<!-- loom: issue tools withheld (DL-2416) --> Loom's agents do not get the issue tools, so they file no issues here and cannot link one: link the issue yourself. On GitHub they can file one with the `gh` command line.

## Troubleshooting

- **Background fetch or start from origin cannot authenticate, but `git fetch` works**: These fetches never prompt, so T3 Code clears `GIT_ASKPASS` for them. For a noninteractive helper, set both `GIT_ASKPASS` to the helper path and `T3CODE_GIT_PRESERVE_ASKPASS=1` on the host, then restart. This preserves only Git’s helper. SSH prompts and interactive Git Credential Manager dialogs stay disabled, including on Windows. See [service.env](./background-service.md#configure-the-service-environment).
- **Fork PR badge missing**: Set upstream with `git branch --set-upstream-to=<remote>/<branch>`.
