## The integration tracks: how they work on this machine

Two tracks make the merged tree pass its checks after Gate 1: the **server
track** (`packages/contracts`, `packages/shared`, `packages/provider-core`,
`packages/provider-pi`, `scripts`, `evals`, `apps/server`) and the **client
track** (`packages/client-runtime`, `apps/web`, `apps/mobile`, `apps/desktop`,
and `packages/terminal-ghostty` if B.9 left anything there). They edit in
parallel; their heavy commands queue behind one lock (§13). This file is their
procedure. What each has to fix is in the zone files' "Left for the
integration session" sections, Appendix D's expected type errors, and the
saved first pass.

### The loop

1. **Start from the saved first pass**, not from a check of your own:
   `.artifacts/pull21-s1/check/<package>.txt`, one file a package, written by
   the S1 lead straight after the merge commit. Read the whole file for a
   package before editing anything in it. `~/.cache/loom-pull21/heavy.log`
   says what each run cost; the S1 lead's DL row has the counts by rule.
2. **Fix a package's whole list as one batch.** Group by cause: most errors of
   a pull come from a handful of renames and moved modules (Appendix D), and
   one edit clears many lines.
3. **Then run that package's check once**, through the wrapper, saving the
   output over the old file:
   `$R/tools/heavy.sh s2a-check-server 8G vp run check apps/server > .artifacts/pull21-s1/check/apps_server.txt 2>&1`
   Use the cap the first pass showed the package needs (its peak plus 1 GiB),
   not the starting figure of §13.
4. **Three runs a package.** If the third is not clean, write a DL row saying
   what is left and why before a fourth. A check is never run to see whether
   one edit helped.
5. **Tests: only the files beside what you changed**, from the package
   directory, through the wrapper, four workers:
   `cd apps/server && VITEST_MAX_WORKERS=4 ../../$R/tools/heavy.sh s2a-tests 6G vp test run src/loom/link/crossing.test.ts src/persistence/Sqlite.test.ts`
   Name the files. No directory, no full suite: S3 runs every suite once.
6. **Order within the server track:** `packages/contracts` first (everything
   imports it), then `shared`, `provider-core`, `provider-pi`, then
   `apps/server`, then `scripts` and `evals`. Within the client track:
   `packages/client-runtime`, then `apps/web`, `apps/mobile`, `apps/desktop`.
   The client track may start on `apps/web`'s saved file while the server
   track is still in `contracts`, but reruns a client check only after the
   server track says `contracts` and `shared` are clean: their errors repeat
   in every package that imports them.
7. **A defect from an overlap reviewer** is fixed by the track that owns the
   file, with the test beside it, and joins the next batch of that package.

### What is new in lint this week (B.1 has the table and the counts)

| Rule | What changed | Who clears it | Expected after S1 |
| --- | --- | --- | --- |
| `no-restricted-imports`: `@t3tools/contracts` | the package root is banned (#64051) | `tools/contractsbarrel.mjs`, run by the S1 lead at the close (512 files on the trial) | 0; a finding is a file the rewriter reported it could not rewrite |
| `effecttsgo/prefer-namespace-import` | off to error, for `effect` and `@effect/platform-node` (#64050) | `tools/effectbarrels.mjs`, run by the S1 lead at the close (74 files on the trial) | 0 |
| Oxlint 1.96 to 1.99, the Effect build 0.76 to 0.80 | the same rule names report more: `react/exhaustive-effect-dependencies`, `react/set-state-in-effect`, `react/immutability`, `react/static-components`, `react/no-array-index-key`, `no-unused-private-class-members` | the client track, by fixing; a suppression only with its reason | cannot be counted by reading. 50 Loom-only web and phone files hold 76 effects |
| `t3code/no-mock-soup-in-tests` | its allow-list lost four upstream paths | nobody: none is a file Loom edits | 0 new |
| `t3code/no-raw-mcp-registration` | tests name `McpServer` only as a namespace import | the rewriter | 0 |

A suppression is `// oxlint-disable-next-line <plugin>/<rule> -- <reason>`.
Suppress only where the fix would change behaviour, and name each in a DL
row: the review of the tracks' production edits reads every one.

### Standing rules, carried

- **A track does not move production wiring to make a test pass.** Loom's
  session composer sits at one place in
  `apps/server/src/orchestration-v2/runtimeLayer.ts`'s production chain
  (`Layer.provide(LoomSessionComposerLive)`, below the cleanup provide and
  above `Layer.provideMerge(layerLeaves)`; trial l.482, l.486, l.487). Moving
  it made every pi thread start with no role or skills in pull 19, silently.
  `runtimeLayer.loom.test.ts` is re-pointed, never weakened.
- **Three provide chains sit at exactly 20 steps**, TypeScript's limit: two in
  `apps/server/src/server.ts` and one in `ws.ts` (B.3). A layer any session
  adds there goes into an existing group.
- **Rule T** (§7.1): a Loom line that only keeps an upstream test building
  goes with that test; never `Layer.mock`, `vi.mock` or a Proxy in an upstream
  test file.
- **Every production file a track edits gets a DL row saying why.**
- **The document linter**, if S1's run failed: the client track fixes it
  first, because the eval and every plan wait on it.
- **`vp run lint:mobile`**: once, by the client track, through the wrapper
  (cap 4G), after its last phone edit.
- **Not done this pull:** the `/preview` screenshot pass, the full server
  suite inside the server track, `vp run check:changed`, any check of the
  whole tree (§2.3).

### What each track hands back

The last saved check output of each of its packages (exit 0), the heavy-log
lines of its runs, its DL rows (one a production file), the tests it ran by
name, anything it suppressed, and any `follow-ups.md` row it added.
