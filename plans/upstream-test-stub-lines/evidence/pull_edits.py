"""Loom's edits to the 78 fixture-only files during pulls 15 to 19, raw and by kind.

Run from the repo root: `python3 plans/upstream-test-stub-lines/evidence/pull_edits.py`.
Prints the per-pull table and writes pull-edit-hunks.tsv (one row per hunk, whitespace ignored).

A pull's Loom commits are the first-parent, non-merge commits of its PR (`<main before>..<PR head>`),
the audit's own definition; it reproduces the audit's 876 lines and `ws.test.ts`'s 552.
"""
import re, subprocess, collections, os, sys
FILES = [l.strip() for l in open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "fixture-only-files.txt")) if l.strip()]

# pull, main before the PR merged, PR head  (PRs #537 #595 #634 #651 #718)
PULLS = [(15, "ce1bdbcd96b", "0f9a8b32eb0"), (16, "7e349022a83", "72725777fdc"),
         (17, "3bbdef222d7", "d5273bad0db"), (18, "1ccf5ef2b5d", "2b969be00e7"),
         (19, "08228f123a5", "a50b47e4144")]

def git(*a):
    return subprocess.run(["git", *a], capture_output=True, text=True, check=True).stdout

def commits(p1, p2):
    return git("rev-list", "--first-parent", "--no-merges", "--reverse", f"{p1}..{p2}").split()

def numstat(c, w):
    out = git("show", *(["-w"] if w else []), "--numstat", "--format=", c, "--", *FILES)
    return [(int(a) + int(d), f) for a, d, f in (l.split("\t") for l in out.splitlines() if l.strip())]

def w_hunks(c):
    out = git("show", "-w", "-U0", "--format=", c, "--", *FILES)
    res, f = [], None
    for line in out.split("\n"):
        if line.startswith("+++ b/"): f = line[6:]
        elif line.startswith("@@"): res.append({"file": f, "added": [], "removed": []})
        elif line.startswith("+") and not line.startswith("+++"): res[-1]["added"].append(line[1:])
        elif line.startswith("-") and not line.startswith("---"): res[-1]["removed"].append(line[1:])
    return res

# The RPC-list wrap re-indents upstream's option block, so its hunks are matched by that block's lines.
WS_RPC = r"LOOM_WS_METHODS|RpcServer\.makeNoSerialization|^\s*\},$"
RULES = [  # first match wins, tested against the hunk's added text, or its removed text if none
    ("behaviour", r"one (active )?project per root|\[64, 1\]|withLoomPiOff|loom_thread_search|withLocalBin|configureCodexManually|radio\(|role=\"radio\"|nativeRequestRef|deriveId|No model selected|Nothing to compact|command_output\.delta|Upstream streams a shell|streamed deltas are live|DateTime\.makeUnsafe|turn-item\.updated|status: \"running\"|data-right-panel-tabbar|workstream: _workstream|a Loom workstream child|watch-owed|workspace/watch|import \* as DateTime"),
    ("ledger", r"loomMigrationsTable|runLoomMigrations"),
    ("mock", r"vi\.mock|readThreadShell: \(\(\) => null\)"),
    ("service", r"Layer\.(mock|succeed)\(|provideLoomShellServices|provideService\(Loom|LoomStore|LoomGoalBroadcast|LoomThreadConsult|LoomCacheBroadcast|LoomDeploy|LoomUsageLedger|ReviewAuthorship|ReviewSnapshotService|ProviderHealthRegistry|current: Effect\.succeed|streamChanges: Stream|snapshot: Effect\.succeed|goals: \{ listLive|retractUsageLimits|resolveRemoteStatusRepository|layerNoLoomWorkstream|getWorkstream"),
    ("field", r"blocking: true|kind: \"line\"|comment\.kind|\.kind !== \"mdx-anchor\"|selectedModels|showOnlySelectedModels|onSelectedModelsChange|onShowOnlySelectedModelsChange|remoteEditorSshHost|absolutePath: null|revealPath|revealRequestId|login: null|openQuestions: \[\]|contextWindowMeterEnabled|loom: (true|false),|matchedThreadId|hiddenModels|modelOrder|providerModelPreferences|kind: \"files\""),
]
# Hunks the rules cannot read (a closing bracket, a comment line): the file's one reason.
FALLBACK = {
    "apps/server/src/usage/UsageService.test.ts": "behaviour",
    "apps/server/src/orchestration-v2/ProjectionMaintenance.test.ts": "behaviour",
    "apps/mobile/src/lib/filePreview.test.ts": "rewrap",  # pull 17's `vp fmt` re-wrap (DL-2690)
    "apps/server/src/ws.test.ts": "rewrap",  # what -w leaves of a formatter re-wrap
}
# Whole-file answers where the rules cannot see the reason.
FILE_KIND = {
    # upstream's legacy-id case dropped with Loom's legacy id arm (pull 17)
    "apps/server/src/provider/ProviderOrchestrationAdapterInfrastructure.test.ts": "other",
    "apps/server/src/orchestration-v2/ProviderEventIngestor.test.ts": "other",
}
# A Loom test case that sat in the file at the time (since moved to a Loom file by PR #718).
LOOM_CASE = re.compile(r"ends the session in error when Pi exits while a Loom background job runs")

def kind(h):
    f = h["file"]
    if f in FILE_KIND: return FILE_KIND[f]
    text = "\n".join(h["added"]) or "\n".join(h["removed"])
    if LOOM_CASE.search(text): return "loom-case"
    if f.endswith("src/ws.test.ts") and re.search(WS_RPC, text, re.M): return "rpc"
    for k, rx in RULES:
        if re.search(rx, text, re.M): return k
    return FALLBACK.get(f, "unclassified")

def main():
    raw = collections.Counter(); now = collections.Counter(); byk = collections.Counter()
    wsraw = collections.Counter(); wsw = collections.Counter(); wsk = collections.Counter()
    rows = []
    for n, p1, p2 in PULLS:
        for c in commits(p1, p2):
            for v, f in numstat(c, False):
                raw[n] += v
                if f.endswith("src/ws.test.ts"): wsraw[n] += v
            for v, f in numstat(c, True):
                now[n] += v
                if f.endswith("src/ws.test.ts"): wsw[n] += v
            for h in w_hunks(c):
                k = kind(h); v = len(h["added"]) + len(h["removed"])
                byk[(n, k)] += v
                if h["file"].endswith("src/ws.test.ts"): wsk[k] += v
                first = (h["added"] or h["removed"])[0].strip()[:90]
                rows.append(f"{n}\t{c[:11]}\t{k}\t{v}\t{h['file']}\t{first}")
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "pull-edit-hunks.tsv"), "w") as fh:
        fh.write("pull\tcommit\tkind\tlines\tfile\tfirst_line\n" + "\n".join(rows) + "\n")
    kinds = ["service", "rpc", "rewrap", "field", "mock", "behaviour", "ledger", "loom-case", "other", "unclassified"]
    print("Lines Loom edited (added + deleted) in the 78 files, per pull")
    print("pull\tall lines\tignoring whitespace\t" + "\t".join(kinds) + "\tws.test.ts all\tws.test.ts ignoring whitespace")
    for n, _, _ in PULLS:
        print(f"{n}\t{raw[n]}\t{now[n]}\t" + "\t".join(str(byk[(n, k)]) for k in kinds) + f"\t{wsraw[n]}\t{wsw[n]}")
    print(f"total\t{sum(raw.values())}\t{sum(now.values())}\t" + "\t".join(str(sum(byk[(n, k)] for n, _, _ in PULLS)) for k in kinds)
          + f"\t{sum(wsraw.values())}\t{sum(wsw.values())}")
    print("ws.test.ts ignoring whitespace, by kind:", dict(wsk))
    # Context: every line the same commits changed outside documents and the lockfile.
    outside = [":(exclude)docs", ":(exclude)plans", ":(exclude)recaps", ":(exclude)explainers", ":(exclude)pnpm-lock.yaml"]
    everything = sum(
        int(a) + int(d)
        for _, p1, p2 in PULLS for c in commits(p1, p2)
        for a, d, _f in (l.split("\t") for l in git("show", "--numstat", "--format=", c, "--", ".", *outside).splitlines() if l.strip())
        if a != "-"
    )
    print(f"all lines those commits changed outside docs, plans, recaps, explainers and the lockfile: {everything}")

if __name__ == "__main__":
    main()
