# Source control

T3 Code integrates with GitHub, GitLab, Forgejo, Gitea, Bitbucket, Azure DevOps, GitCafe, Cursor Origin, Linear, and Jira Cloud to clone/publish repos, review and merge pull requests, manage issues, and watch CI.

## Connect an account

Install Git and authenticate on the machine running your T3 Code server (for remote environments, do this on the remote machine), then click **Rescan** in **Settings → Source control & issues**.

| Host                | Setup                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **GitHub**          | 1) Save a token in **Settings → Source control & issues → GitHub**, 2) set `GH_TOKEN` (`GH_ENTERPRISE_TOKEN` + `GH_HOST` for Enterprise), or 3) sign in with [GitHub CLI](https://cli.github.com/) 2.81.0+ (`gh auth login`; use `--hostname` for Enterprise). Pick accounts or disable hosts in Settings when multiple `gh` logins exist.                                                                                |
| **GitLab**          | Install [GitLab CLI](https://gitlab.com/gitlab-org/cli) and run `glab auth login`. Images and videos uploaded to a private project's merge requests load through this login on GitLab 17.4+; older versions show them as unavailable.                                                                                                                                                                                     |
| **Forgejo / Gitea** | Install [`fj`](https://codeberg.org/forgejo-contrib/forgejo-cli) (`fj --host https://your-server auth add-token`) or [`gt`](https://gitea.com/gitea/cli) 2.0+ (`gt auth login --host https://your-server`; it replaces the archived `tea`, so sign in again). Prefers `fj`, falls back to `gt` (use `gt` for subpath-hosted servers). Use full URLs when multiple servers exist.                                          |
| **Bitbucket**       | Save a repo/project/workspace **Access token** or **Atlassian email + API token** (see [Bitbucket tokens](#bitbucket-tokens) for what access each token needs) in **Settings → Source control & issues → Bitbucket**, or set `T3CODE_BITBUCKET_ACCESS_TOKEN` / `T3CODE_BITBUCKET_EMAIL` + `T3CODE_BITBUCKET_API_TOKEN` in the server env (or [`service.env`](./background-service.md#configure-the-service-environment)). |
| **Azure DevOps**    | Install [Azure CLI](https://learn.microsoft.com/en-us/cli/azure/), run `az extension add --name azure-devops`, then `az login`.                                                                                                                                                                                                                                                                                           |
| **GitCafe**         | Save a token in Settings, set `CAFE_TOKEN` (+ `CAFE_HOST`), or install `@gitcafe/cli` and run `cafe auth login --host https://git.cafe/api`. Line comments are not yet supported; stack merges/updates are native.                                                                                                                                                                                                        |
| **Cursor Origin**   | Install [Origin CLI](https://cursor.com/docs/origin/cli) and run `origin auth login` (`origin auth setup-git` if push prompts for credentials). Uses private HTTPS repos; GitHub-mirrored PRs stay on GitHub.                                                                                                                                                                                                             |
| **TanStack Source** | Save a token in Settings, set `SRC_TOKEN`, or run `src auth login --web`. Supports live CI logs, private PRs on public repos, and issues.                                                                                                                                                                                                                                                                                 |

### Several GitHub accounts

With more than one `gh` login on a host, pick a login per repository owner (such as your company's organization) under **Settings → Source control & issues → GitHub**, and per repository in a project's **Source control** settings. A repository's choice wins over its owner's, then the host's account, then the active `gh` login; a login `gh` no longer holds falls through to the next. A saved token or `GH_TOKEN` still wins over every choice. Choices are set on web and desktop.

The choice covers T3 Code's own GitHub reads and writes, and agents: Codex, Claude, Antigravity, OpenCode, Pi, Muse, Kiro, and ACP registry agents get the chosen login's token as `GH_TOKEN` on github.com and GHE.com, so `gh` in their session acts as that account. Cursor and external OpenCode servers keep their own credentials, and on GitHub Enterprise Server agents keep `gh`'s login for that host. A provider instance that sets its own `GH_TOKEN` or `GITHUB_TOKEN` keeps it. Claude picks up a changed choice on its next turn; other agents keep the token they started with until their session restarts, so stop the thread or restart the server after changing an account. Git clone, fetch, and push keep using Git's own credentials.

Update the server and every connected client before using these choices: an older client can drop them when it changes a host's account.

### Bitbucket tokens

- **Access token**: Create it in the settings of the repository, project, or workspace it should reach. It reaches nothing else. Give it read and write access to repositories and pull requests. A read-only token can show pull requests but cannot open, comment on, or merge them. For agents to read the logs of a failed pipeline, also give it read access to Pipelines; to run the pipeline again, write access too. To publish new repositories, use a workspace access token and also give it the `repository:admin` scope. A repository or project access token cannot publish.
- **Atlassian email + API token**: The token reaches every repository your Atlassian account can. Click **Create an API token** under the API token field. It opens Atlassian's token page with the Bitbucket app, every scope T3 Code uses, and a 30-day expiry already selected. You can change the expiry before you create the token. The scopes are `read:user`, `read:workspace`, `read:repository`, `write:repository`, `admin:repository`, `read:pullrequest`, `write:pullrequest`, `read:pipeline`, and `write:pipeline` (each ending in `:bitbucket`). `admin:repository` is only needed to publish new repositories. `read:pipeline` lets agents read the logs of a failed pipeline, and `write:pipeline` lets them run it again; a token created without them keeps working for everything else. Use the same scopes for a token you set in the server env. A saved access token wins over the API token, so clear the **Access token** field when you switch to an API token.

> Note: Git `push` and `clone` still require Git SSH/HTTPS credentials on the server, separate from API tokens.

> Note: With several `gt` servers and no `fj` login, `owner/repo` and newly published repositories go to `gt`'s default server (`gt config set default_host https://your-server`). With several `gt` accounts on one server, pick one with `gt auth switch <user> --host https://your-server`. If an SSH remote uses a different host name than the server's web address, run `gt config set ssh_host <ssh-host> --host https://your-server`.

## Show Git actions

Web and desktop hide **Git actions** by default, even after an update if you have no saved preference. To show the row, turn on **Git actions** in the thread details card's right-click menu or in **Settings → Appearance → Thread details**.

Select **Cancel** during **Push** or **Commit & push** to stop the action. This keeps any completed commits and won't undo a push the remote already accepted.

## Start, clone, or publish a project

- **New project**: Run **New project** from the command palette (`Cmd/Ctrl+K`) or **Add Project** to initialize a new Git repo in `~/.t3/projects/<slug>` with a README, icon, and first commit (optionally creating a private GitHub repo).
- **Clone**: Use **Add Project** to pick a host (enable non-GitHub hosts in **Settings → Source control & issues**) or paste a Git URL or web page URL. Cloning runs in the background so you can draft your first prompt immediately; falls back to HTTPS if SSH auth fails, and to SSH if GitHub HTTPS auth fails. Enable **Clone into host folders** (**Settings → Threads**, or **Source control** on mobile) for `ghq`-style `<host>/<owner>/<repo>` paths.
- **Publish**: For a local repo without a remote, choose **Publish Repository** in [Git actions](#show-git-actions) to create the remote, add `origin`, and push commits.

## Review turn changes

A turn's diff shows only that turn's own edits, commits, and conflict fixes—excluding unrelated files brought in by a pull, merge, or rebase. Use the branch comparison to view everything changed against your base branch.

The Turn list offers only turns that changed a file. <!-- loom: change review -->

<!-- loom: stacked branch base -->

With the comparison target on **Automatic**, **Changes** compares the branch with the one it was
cut from: the base T3 Code recorded when it made the branch, else an upstream with a different
name (as `git checkout -b my-pr origin/earlier-pr` sets), else the default branch. A branch cut
from another pull request's branch therefore shows only its own changes. The target names the base
in use.

- **Commits view** (web/desktop): Switch the Diff pane source picker to **Commits** to inspect the latest 100 local commits one by one.
- **Commit links**: Links to local commits open in the Diff pane (follows **Settings → Diffs → Open pull requests in T3 Code**; `Cmd/Ctrl+Click` opens in browser).
- **Multi-repo projects**: Use the repository picker in the Diff pane and expand per-repo rows in thread details. See [Projects with several repositories](./multi-repo-projects.md).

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

- **Create**: Commit, push, and open PRs from a thread's [Git actions](#show-git-actions). Configure AI-generated commit/PR writing style in **Settings → Source control & issues → Commits & pull requests** (**Repository conventions** or **Custom instructions**).
- **Review**: Open **Pull requests** to inspect diffs, comments, checks, commits, and request reviewers. Draft line comments stay local until submitted. If new commits are pushed while you review, click **Load new commits** before merging or submitting.
- **Saved views**: Save and update filter/sort setups under **Views → Save current view** (stored per device).
- **Mark files viewed**: Check off files in the **Code** tab to collapse them (reopens as **Changed** on new pushes). Syncs natively with GitHub; stored on your T3 Code server for other hosts.
- **Mobile**: Open **Pull requests** across environments (cached lists, details, guides, and diffs stay readable offline). Tap **Work on PR** to start a worktree thread on the PR's branch.
- **Quick actions & options**:
  - Enable **Remove agent credits when merging** in **Settings → Source control & issues** to strip recognized agent co-author/generated-by trailers on GitHub merge/squash commits (keeps human co-authors).
  - Hold `Shift` in the GitHub PR list (web/desktop) to drag-close multiple PRs (`Esc` cancels).
  - GitHub, GitLab, and Azure DevOps support auto-merge; GitHub also supports approving fork workflows and opening revert PRs.
  - Azure DevOps comments must be edited on the host site; Bitbucket cannot reopen declined PRs.

### Review guides (beta)

Turn on **Settings → Source control & issues → Review guides** to add a **Guide** tab to pull requests. Click **Write guide** to have Claude or Codex read the PR in a temporary read-only checkout and produce an ordered tour of the change (highlighting **Look closely** spots and grouping mechanical changes at the end).

- Customize emphasis/ordering via **Review guide instructions** in **Settings → Source control & issues** (project-overridable).
- On web, select lines in any stop to add review comments or ask an agent about that stop.
- Agents can also generate guides for multiple PRs when asked. Choose **Rewrite guide** from the PR's **⋯** menu after new pushes.

### Pull request sharing across environments

Disabled by default. In **Settings → Environments → Pull request sharing** (**Pull request routing** on mobile), opt in trusted environments to **Read PRs** or **Read and act** so review reads/actions can route through another connected environment signed into the same account on the same host (credentials never leave their machines). Enable on both source and target environments; only grant **Read and act** to environments you control.

## Linked pull requests and watching

Threads can link multiple PRs (even across repos on the same host). Creating a PR via Git actions, `gh pr create`, `glab mr create`, or an agent's `link_pull_request` links it automatically; manage links from **Linked items** or the command palette.
For a custom review URL, give the agent the full URL, repository path, and numeric review ID.
Without a supported hosting integration, the link is saved but its status cannot be tracked.

- **Agent PR tools**: Agents can read, open, update, comment on, and merge PRs in the thread's repo using your configured sign-in (refusing merges if the head moved since last read). <!-- loom: upstream PR tools withheld (DL-2418) --> Loom's agents do not get these tools: they work pull requests with the `gh` command line under your sign-in, and their own tools link, unlink and watch a thread's pull requests.
- **Watch / babysit a PR**: Ask an agent to watch or babysit a PR (or toggle it in **Linked items** / click the eye icon in thread details). The server checks watched PRs every 2 minutes. On hosts like Forgejo that offer separate check results but no live updates, it also polls running checks every 30 seconds. It wakes the agent on failed checks, passed required checks, new comments/reviews from others, conflicts, merge-queue drops, or merge/close.
  - Watched threads stay in the **Working** section while checks run (or until merge/close if the agent is waiting to act) and never auto-settle.
  - Watching stops automatically on merge/close, Stop, settle/archive, 10 comment-only wakes in a row, or 8 consecutive read failures. Subagents cannot watch PRs—the parent thread watches instead. <!-- loom: DL-471 --> A Loom workstream thread watches its own pull request.

## GitHub stacks

The Pull requests page displays stack layer positions and navigation:

- **Merge stack**: Merges the selected PR and every open layer below it together, respecting branch rules and merge queues.
- **Rebase stack**: Updates remote branches bottom-to-top without modifying your local checkout (may rewrite history and restart checks).

## Issues

Open **Issues** from the sidebar utility row or **Open issues** in the command palette to browse, filter, search, save views, comment, edit, and transition issues across GitHub, GitLab, Azure DevOps, Forgejo, Linear, and Jira Cloud.

- **Linear**: Connect an API key in **Settings → Source control & issues** and bind one or more teams per project (supports multiple Linear accounts). Agents file new issues in the first bound team unless another is named. <!-- loom: issue tools withheld (DL-2416) --> Loom's agents do not get the issue tools, so they file no issues here; on GitHub they can file one with the `gh` command line. An issue linked by its full URL needs no binding: any thread, No project threads included, can open and change an issue from a connected workspace, as far as your Linear account allows.
- **Jira Cloud**: Connect your site (`yourteam.atlassian.net`), account email, and an [API token](https://id.atlassian.com/manage-profile/security/api-tokens) in **Settings → Source control & issues**, then bind Jira projects (supports multiple Jira sites and accounts). Issues move along their workflow's transitions; reactions and linked pull requests are not available, and new issues are filed as a Task. On a Jira Service Management issue, a comment is an **Internal note** the customer never sees unless you switch it to **Reply to customer** before sending.
- **Link to threads**: Click **Link to this thread** on an issue beside a thread (or let agents call `link_issue`) to track it in **Linked items**. <!-- loom: issue tools withheld (DL-2416) --> Loom's agents cannot call `link_issue`, so link the issue yourself.
- Remote issue writes require the `source-control:write` scope.

## Troubleshooting

- **Not authenticated**: Run the host's CLI login on the server and click **Rescan** (for Bitbucket/tokens, verify Settings or server env vars).
- **GitHub verification fails**: Upgrade `gh` to 2.81.0+ or save a token in Settings.
- **Push fails**: Check Git SSH/HTTPS credentials separately from API auth.
- **Background fetch or start from origin cannot authenticate, but `git fetch` works**: These fetches never prompt, so T3 Code clears `GIT_ASKPASS` for them. If a helper that never opens a dialog or waits for input supplies your credentials, set `T3CODE_GIT_PRESERVE_ASKPASS=1` in the server's environment (for the background service, in [`service.env`](./background-service.md#configure-the-service-environment)).
- **Fork PR badge missing**: Set upstream with `git branch --set-upstream-to=<remote>/<branch>`.
