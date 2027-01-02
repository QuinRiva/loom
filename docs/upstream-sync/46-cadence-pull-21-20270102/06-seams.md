## 6. Seams, read and recorded

A seam is a place where this week's upstream meets something Loom does. Each
entry says what upstream changed, what Loom loses if the merge follows the
obvious path, and where the exact resolution is. Everything here was read in
the two trees and the trial merge; nothing was run. Pull 20's runbook listed
89 seams at length; this one lists 53 short ones, because the detail now lives
in the zone files, each of which was tested by resolving its files in a
scratch copy and running its proofs there and on the unresolved trial.

**The pattern to carry into every file this week:** upstream's 353
performance commits often leave a Loom line untouched and change what it is
given. The research thread on the server core found its five worst cases by
asking one question of each Loom line outside a marker: *what query, prop or
list feeds this, and is it the same at the target as at the base?* Seams
marked **narrowed** are of that kind.

### Checks, the install and the toolchain

1. **The contracts barrel is gone** (#64051). `packages/contracts/src/index.ts` is deleted and every import names a module. 39 conflicted files carry it as a one-line hunk at the top (the lanes fix those); 512 of Loom's own files are rewritten by `tools/contractsbarrel.mjs` at the close. Loom keeps its old barrel under another name, `src/slackBridge.loom.ts`, as the package's root export for one consumer outside the repository, the cockpit's Slack bridge; upstream's lint rule still bans the root inside the repository (DL-4535, DL-4536; B.1, Appendix D).
2. **Effect sub-barrel imports are a lint error** (#64050), and so are names imported straight from an Effect module and from `@effect/platform-node`. 74 Loom files, rewritten by `tools/effectbarrels.mjs`.
3. **Every `exports` entry changed notation** (#62970: an object became a plain string), so `packages/client-runtime/package.json` and `packages/shared/package.json` conflict over a thousand lines each. Loom only ever added keys; a script writes the manifests and a second proves all 38 Loom subpaths survive (DL-4530; B.1).
4. **Package test settings moved to `vite.package.config.ts`** (#68871), a new file with no marker. Loom's test setup that keeps an agent shell's commit trailers out of tests must follow (DL-4534). Package `test` scripts are gone; `vp test run` from the package directory is the command.
5. **Newer lint reports more under the same rule names** (Vite+ 1.9 to 1.12, Oxlint 1.96 to 1.99, the Effect build 0.76 to 0.80). Not countable by reading; 50 Loom-only web and phone files hold 76 effects ([`s2-integration.md`](s2-integration.md)).
6. **Node 26.15.1 is pinned** and nothing in the server checks it (§5.3). The pull's commands use a private copy; the deploy runs on the service's 26.13.1.
7. **`check:changed`'s translation step became a list** (`i18nApps`). Loom keeps it empty; its old `const runI18n = false` would leave the list undefined (DL-4538, DL-4564).
8. **The hand-back eval** runs once on the merged branch (`../README.md`). This week's model-read changes that reach pi are three injected notes and the pi extension's deferral of tools (§4.4, §4.5).

### Server core (B.3; the core lane)

9. **Writes are prepared before they commit** (#69647) **[narrowed]**. Upstream now projects most commands before the transaction. Loom's own tables (thread history, attention) are written by a projection that reads the event's stored row, which does not exist yet. One condition sends any event that touches Loom's tables down upstream's step-by-step path (B.3 U1, DL-4593).
10. **The settlement sweep reads fewer fields** (#60811) **[narrowed]**. It dropped the field that says when a thread was last opened, which Loom's rule "a finished root settles once opened" needs (U2, DL-4594).
11. **The start-of-run snapshot is skipped when one is inherited** (#69638, #50132) **[narrowed]**. In a checkout two threads share, Loom takes its own snapshot at each run so a thread's diff shows only its own edits. Upstream also reverted its own version of that snapshot (#62672), so Loom's is the only one: pull 20's follow-up to delete it is withdrawn (U11, U12, DL-4592).
12. **A fork whose source has no run reads nothing** (#63958) **[narrowed]**. Right for side chats, wrong for a thread imported from the old app: `/handoff` from one would fail (U4, U5, DL-4595).
13. **Steers sent during worktree set-up are joined into the first prompt** (#62428). Joined, they lose Loom's author label ("[From the human]"). Pi opts out and keeps them queued (U7, U14, DL-4591).
14. **"Is this a sub-thread" moved above its conflict** (#67294), in `ProviderSessionManager.ts`. Upstream's side of the hunk is empty; taking it drops the exemption that lets a Loom child (a shipper) watch its own pull request. Loom's test and upstream's captain test are kept together, in three files (DL-4511; §4.3).
15. **Three injected notes tell an agent to call a tool Loom withholds** (`t3_thread_organize`, `t3_thread_send`, a pull-request merge tool), in files with no marker. Each loses the instruction and keeps its fact (DL-4513, DL-4551, DL-4552; §4.4).
16. **A side chat's hand-off lost the name of the thread to ask** (#60660 deleted `sourceThreadId`). Two lines put it back as a Loom field (U16, DL-4597).
17. **A steer delivered twice after a restart.** Upstream re-sends unread steers (#66786); Loom's stash also re-sends them. One Loom clause in `ProviderRuntimeRecoveryService.ts` closes the pending ones so only the stash sends: the hunk must keep both sides (DL-4602).
18. **Loom's session composer at the production root.** Unchanged and not conflicted: in the trial `runtimeLayer.ts` has the cleanup provide at l.482, `Layer.provide(LoomSessionComposerLive)` at l.486 and `Layer.provideMerge(layerLeaves)` at l.487. Nothing in S1 touches it; the integration tracks must not move it (pull 19's worst defect).
19. **Three provide chains are at TypeScript's limit of 20 steps**: two in `server.ts`, one in `ws.ts`. Anything added goes into an existing group. Next week's pull will probably push one over (a follow-up groups them).
20. **Captains' code runs in the orchestrator for everyone.** #67294 reshaped 2,000 lines of `Orchestrator.ts`, mostly locking for moves between threads. It is taken as written; Loom's lines sit beside it in ten hunks.

### Pi, providers, usage (B.4; the server lane)

21. **Pi is told how long the handed-off history is** (#67041, #69377). Loom's author label, expanded quotes and panel notes shift that position, so "keep both sides" at `adapter.ts` @4878 is wrong: an old skill could load or a named one be missed (DL-4630).
22. **Live context usage for pi** (#63569) moved where spend is added, outside any marker: left alone, a running turn counts its latest message twice (DL-4631).
23. **The pi extension defers tools** (upstream loads T3 Code's tool servers on first use, #64123). A tool Loom hides must be checked before the deferral, or it is offered late instead of never (B.4; §4.5).
24. **Provider settings and update checks were rebuilt** (#65586, #64432). A Loom-only call in `managedProvider.ts` needs a third argument, or it wipes the provider's sign-in state (DL-4636). Loom's bundled pi still cannot be updated from Loom; its row can now say "Could not check for updates".
25. **GitHub Copilot is a built-in provider** (#64534). Loom's registry stays pi-only; Copilot's usage reader is added like the others, and the settings list of providers disabled by default gains it and never pi (DL-4521).
26. **Loom's subscription usage through the Claude proxy** is untouched in substance: upstream changed imports and one sentence. All of Loom's hub readings stay.

### Server platform (B.5; the server lane)

27. **The migration gate has two branches** (#61921): the `t3` command's and the server's. Loom's clause (also run when only a Loom migration is pending) belongs in both; the existing test reaches only one. A new test and an empty-home boot prove the other (DL-4563, DL-4610; §10 boot B).
28. **Four new upstream functions write with Git without Loom's foreign-home guard** (DL-4550, DL-4612, DL-4613). A dev server on a copied database would otherwise write into the live checkout's repository.
29. **The refusal to start a second server on a live home moved above its conflict** in `serverCommand.ts` (#66394); upstream's side loses it (DL-4611).
30. **Git status: Loom's one poller a repository against upstream's new parallel refresh** (#63174, #69758) **[narrowed]**. Three faults if resolved naively: Refresh answering for the branch just left, the branch picker losing its reload stamp, a `git switch` fetching needlessly or missing its pull request (DL-4614 to DL-4616).
31. **Small ones that compile:** the 8 MB limit for plans sits under a parameter upstream reused (DL-4618); the file-chip lookup no longer keeps the file index alive (DL-4619); the terminal's viewers moved to a list Loom's process scan does not check, so tabs stop showing the running command (DL-4620); two columns now sit at one place in `scheduled_tasks` and their order must match in seven hunks (DL-4625).

### Shared packages and the phone (B.9, B.10; the packages lane)

32. **The phone's thread-list logic moved into `packages/client-runtime`** (#62970), shared with upstream's second phone app. Loom's rules (attention flags on rows, flagged threads staying in the inbox, archived and sub-thread search rows) stay on the phone's side: a wrapper in `threadList.ts`, the flag in the row, and one import in `useThreadList.ts` that has no marker. Upstream's empty side of a 688-line hunk compiles and the phone loses its flags (DL-4710; B.10).
33. **The phone's fast start reads saved rows without a schema** (#70499) **[narrowed]**. Loom's open questions come back with a time as text, and the phone's date formatter throws on it: a workstream screen opened just after launch could crash (DL-4672). The same fast start marks rows as already saved, so a goal edit made then would not be stored (DL-4671).
34. **"Sign in required" moved to a new function** in the client's connection driver (#63094), with no marker (DL-4670).
35. **Thread links are parsed with a Markdown parser now**, and the terminal's link finder replaced the patterns Loom borrowed for its chat file chips (#62883). `links.ts` is upstream's whole; Loom's scanner uses upstream's finder, dropping overlapping matches (DL-4553, DL-4654). Measured over the newest 15,000 messages on sloth: no file path lost.
36. **Search puts the best message match first** upstream; Loom's search key silently disables that on web and on the phone. Four one-line edits, two of them on the phone with no marker (DL-4691).

### Web: chat and panels (B.6, B.7; the chat lane)

37. **A clicked file opens in a pop-up** (#63563). Loom sends `.mdx` documents to the side panel from the chat (DL-4515) and from the pop-up's own file tree (DL-4682), because comments and questions in them need the panel; everything else follows upstream's new setting. §8.1 row 3.
38. **The composer's trigger logic moved again** (#64672): the step after detection now lives in client-runtime, which knows no `!`. Loom's `!` thread menu would never open even with its conflict resolved correctly; the type errors invite a cast that leaves it dead. Loom's web-only wrappers now cover detection, continuation and "is it still open" (DL-4650).
39. **Rendered Markdown files lost Loom's links** (#65162): upstream parses the file itself, so `#123` and bare paths become plain text and nothing fails. One new Loom file adds them to upstream's finished tree (DL-4652). Bare file names in a reply lose their lookup the same way (DL-4653) **[narrowed]**.
40. **Saving a comparison writes nothing unless a draft was published** (#62524), and reports success. Loom's changed-file view publishes late: typing could be lost with only a missing-argument type error as a hint (DL-4681).
41. **`ThreadNow.tsx`**, where last pull's one silent crash was: upstream now explains a failed first load itself. Loom keeps only the reason for a failed resync, as a prop, always rendered as text (DL-4655).
42. **Four names are used but no longer declared** in silently merged files: `onOpenThread` (`ChatHeader.tsx`), `configuredHostedAppUrl` (`MarkdownThreadLink.tsx`: any thread link in chat would throw), `DeepMutable` (`composerDraftStore.ts`), and on the server `markSearched`. Found by `tools/names.cjs`; each is an unmarked edit.

### Web: sidebar and settings (B.8; the sidebar lane)

43. **The provider card is deleted** (#65586). Its 13 Loom lines ("show only selected models", the switch and the two bulk buttons) go to `ProviderInstanceDetail.tsx`, and hidden models must also set upstream's `isHidden` so they leave the composer's @ menu (DL-4561, DL-4562).
44. **Sidebar search results moved to a new component**, `sidebar/SidebarSearchResults.tsx`, with no marker: Loom's rows for archived threads and sub-threads must be drawn there (B.8 SB-2).
45. **Sidebar rows carry captain code beside Loom's attention flags**; Loom's label goes after upstream's captain status (B.8). A root waiting on Carl keeps today's look.
46. **`ThreadStatusLabel`'s compact form is gone upstream**, outside the marker. The tab strip's dot moves into Loom's own `ThreadTabsStrip.tsx`, and the export is not kept (B.8).
47. **The 22 translation catalogues** each conflict on Loom's one string beside two lines upstream deleted. One script keeps Loom's line in all of them (B.8).
48. **Settings → Tools always shows, Labs is shorter, some switches hide behind a search phrase** (#64068, #69000). Loom's own rows are on Maintenance and General and stay searchable; `useAvailableSettingsSearchItems.ts` needs one import back or Settings and the palette throw.

### Loom's own files, outside every conflict (Appendix D)

49. **`LoomLinkClient.ts` would stop the server from starting.** Loom's link between machines classifies upstream's transport failures by reading an object of messages as the file loads; upstream replaced it with a tagged value this week (Appendix D, D.2a, names the commit). The fix matches on the tag; `crossing.test.ts` pins the wording.
50. **Four more Loom-only files lose an import**: the stall sweep's `isNativeMaintenanceCommand` (moved into the contracts), the two phone importers of the message-jump helper (moved into client-runtime), the question rail and the thread-mention helper (D.2). And `formatElapsedDurationLabel` is gone with no exact replacement: six lines in Loom's file keep today's wording.

### The deploy (§5, `deploy.md`)

51. **Nineteen upstream migrations and Loom's 1079 at first boot**: seconds on sloth, an estimated 25 to 45 s on the cockpit. None touches anything Loom made; migration 180 rebuilds search triggers for a table Loom dropped, and asks first whether it exists.
52. **Two machines.** The cockpit deploys and publishes `cockpit-live`; sloth follows and builds the same commit itself, in a unit of its own with no memory limit. `deploy.md` gives the free-memory figure below which a deploy on sloth should not start.
53. **Twelve Loom merges ride along** unless Carl deploys `main` first (§8.1 row 2).
