#!/usr/bin/env python3
"""Measure same-message tool-call ordering failures in pi session files.

The evidence behind plans/tool-call-ordering/intent.mdx and plan.mdx, and the check run again a
week after the change ships. Reads ~/.pi/agent/sessions/**/*.jsonl one line at a time, keeps one
compact record per assistant message that carries two or more tool calls, and prints:

  1. the denominators (messages with tool calls, and those with two or more);
  2. failed later calls by shape, found from the error text of the result;
  3. later bash/bg_start calls that open with `sleep N` (the agents' own guard);
  4. a replay of the waiting rule as built over the recorded durations: what it prevents and adds.

Usage:  python3 plans/tool-call-ordering/measure.py [--since 2026-12-23] [--until 2026-12-27T07:17:30]
        [--new-sessions] [--sessions DIR] [--list] [--rows-out FILE]

A thread created before a release keeps its old pi process, and so the old behaviour, until that
process next restarts. --new-sessions counts only sessions created at or after --since (a session
file is named for the UTC time it was created), which are certain to run the release.

Baseline (the brief's numbers): --until 2026-12-27T07:17:30 with no --since.
Nothing is written unless --rows-out is given; that file holds command text and the first lines of
tool output, so keep it out of the repository and delete it after use.

Python 3 standard library only. Reading 4.5 GB of sessions takes about 15 s and under 1 GB of memory.
"""
import argparse, collections, glob, json, os, re, shlex, sys

T3 = "mcp__t3-code__"

# ---------------------------------------------------------------- reading the session files


def _trunc(v, h=6000, t=1500):
    if isinstance(v, str):
        return v if len(v) <= h + t else v[:h] + "\u2026[%d chars cut]\u2026" % (len(v) - h - t) + v[-t:]
    if isinstance(v, dict):
        return {k: _trunc(x, h, t) for k, x in v.items()}
    if isinstance(v, list):
        return [_trunc(x, h, t) for x in v[:50]]
    return v


def _text(m):
    c = m.get("content")
    if isinstance(c, str):
        return c, False
    parts, img = [], False
    for x in c or []:
        if isinstance(x, dict):
            if x.get("type") == "text":
                parts.append(x.get("text", ""))
            elif x.get("type") == "image":
                img = True
    return "\n".join(parts), img


def _key(args):
    for k in ("path", "command", "id", "url", "file_path"):
        if isinstance(args.get(k), str):
            return args[k][:400]
    return json.dumps(args)[:200]


def _created(path):
    """2026-12-27T07-11-26-467Z_<id>.jsonl -> 2026-12-27T07:11:26"""
    m = re.match(r"(\d{4}-\d\d-\d\dT)(\d\d)-(\d\d)-(\d\d)", os.path.basename(path))
    return "%s%s:%s:%s" % m.groups() if m else ""


def read_sessions(root, since, until, new_only=False):
    """Returns (rows, stats). A message copied into a forked session is counted once."""
    rows, seen, stats = [], set(), collections.Counter()
    for f in sorted(glob.glob(os.path.join(root, "**", "*.jsonl"), recursive=True)):
        if new_only and _created(f) < since[:19]:
            continue
        recs = []
        try:
            fh = open(f, errors="replace")
        except OSError:
            continue
        with fh:
            for line in fh:
                if '"type":"message"' not in line[:400]:
                    continue
                try:
                    d = json.loads(line)
                except ValueError:
                    continue
                m = d.get("message") or {}
                role = m.get("role")
                if role == "assistant":
                    calls = [c for c in m.get("content", []) if isinstance(c, dict) and c.get("type") == "toolCall"]
                    if calls:
                        recs.append(("A", d.get("timestamp") or "", m.get("model"),
                                     [{"id": c["id"], "name": c["name"], "args": _trunc(c.get("arguments") or {})} for c in calls]))
                elif role == "toolResult":
                    t, img = _text(m)
                    recs.append(("R", m.get("toolCallId"), {
                        "err": bool(m.get("isError")), "dur": m.get("durationMs"), "head": t[:700],
                        "tail": t[-500:] if len(t) > 700 else "", "img": img}))
                elif role == "user":
                    t, _ = _text(m)
                    if "job" in t[:3000]:
                        recs.append(("U", d.get("timestamp"), t[:300] + " \u2026 " + t[-900:]))
        res = {x[1]: x[2] for x in recs if x[0] == "R"}
        A = [(i, x) for i, x in enumerate(recs) if x[0] == "A"]
        for n, (i, x) in enumerate(A):
            _, ts, model, calls = x
            if calls[0]["id"] in seen:
                continue
            seen.add(calls[0]["id"])
            if (since and ts < since) or (until and ts > until):
                continue
            stats["messages with tool calls"] += 1
            stats["model|%s|all" % model] += 1
            if len(calls) < 2:
                continue
            stats["model|%s|multi" % model] += 1
            row = {"f": os.path.relpath(f, root), "ts": ts, "model": model,
                   "calls": [{**c, **(res.get(c["id"]) or {})} for c in calls], "next": [], "jobs": {}}
            for _, x2 in A[n + 1:n + 9]:
                row["next"].append([{"name": c["name"], "key": _key(c["args"]),
                                     "err": (res.get(c["id"]) or {}).get("err")} for c in x2[3]])
            for c in row["calls"]:
                if c["name"] != "bg_start":
                    continue
                mm = re.search(r"Started job (j\w+)", c.get("head") or "")
                if not mm:
                    continue
                found = []
                for y in recs[i + 1:i + 400]:
                    if y[0] == "R" and y[1] != c["id"] and mm.group(1) in (y[2]["head"] or ""):
                        found.append((y[2]["head"][:500] + " \u2026 " + y[2]["tail"])[:1400])
                    elif y[0] == "U" and mm.group(1) in y[2]:
                        found.append(y[2][:1400])
                    if len(found) >= 2:
                        break
                row["jobs"][c["id"]] = found
            rows.append(row)
    return rows, stats


# ---------------------------------------------------------------- is a bash command read-only?
# Used only to attribute a failure to the earlier call that caused it. The waiting rule itself
# never reads a shell command. Unknown means "could change something".

RO=set('''ls cat head tail wc grep egrep fgrep rg fd sort uniq cut tr nl tac rev column jq yq diff cmp comm stat file du df pwd echo printf true false test [ [[ cd pushd popd basename dirname realpath readlink which type date printenv id whoami hostname uname ps pgrep free uptime nproc lsblk tree less more strings xxd od hexdump md5sum sha256sum sha1sum base64 seq sleep export local declare read return exit break continue shift : wait
journalctl ss ip ping dig nslookup host lsof zcat zgrep identify ffprobe exiftool pdftotext pdfinfo expr bc getent locale tty ldd numfmt paste fold fmt join shuf dmesg lscpu lsusb lspci timedatectl loginctl nvidia-smi sensors vmstat iostat top htop man help getconf unset shopt let alias hash pidof arp route netstat mount findmnt blkid zipinfo look cksum b2sum namei getfacl lsattr tput stty clear history jobs fg ulimit umask nmcli iw iwconfig ifconfig ethtool tailscale'''.split())
GIT_RO=set('status log diff show rev-parse ls-files ls-tree cat-file blame describe merge-base rev-list shortlog grep for-each-ref check-ignore name-rev reflog whatchanged show-ref count-objects var version help ls-remote symbolic-ref diff-tree diff-index diff-files range-diff cherry verify-commit show-branch'.split())
GH_RO={('pr','view'),('pr','list'),('pr','checks'),('pr','diff'),('pr','status'),('issue','view'),('issue','list'),('run','view'),('run','list'),('repo','view'),('release','view'),('release','list'),('auth','status'),('search','issues'),('search','prs'),('search','code'),('workflow','list'),('workflow','view'),('label','list')}
DOCKER_RO=set('ps logs inspect images version info top stats port diff history'.split())
SYSTEMCTL_RO=set('status is-active is-enabled is-failed list-units list-unit-files list-timers show cat list-dependencies list-sockets get-default'.split())
KEYWORDS=set('if then else elif fi for while until do done case esac in function select time ! { } ( )'.split())
WRAP=set('timeout nice ionice time command env nohup stdbuf'.split())
def split_segments(cmd):
    segs=[];cur=[];i=0;n=len(cmd);q=None;stack=[]
    def push():
        nonlocal cur
        segs.append(''.join(cur)); cur=[]
    while i<n:
        ch=cmd[i]
        if q=="'":
            cur.append(ch)
            if ch=="'": q=None
            i+=1; continue
        if ch=='\\' and i+1<n:
            cur.append(cmd[i:i+2]); i+=2; continue
        if q=='"':
            if ch=='"': q=None; cur.append(ch); i+=1; continue
            if cmd.startswith('$((',i):
                j=cmd.find('))',i); j=n if j<0 else j+2; cur.append('0'); i=j; continue
            if cmd.startswith('$(',i): cur.append('"'); push(); stack.append('dq'); q=None; i+=2; continue
            if ch=='`':
                cur.append('"'); push(); stack.append('bq'); q=None; i+=1; continue
            cur.append(ch); i+=1; continue
        if ch in '"\'': q=ch; cur.append(ch); i+=1; continue
        if cmd.startswith('$((',i):
            j=cmd.find('))',i); j=n if j<0 else j+2; cur.append(' 0 '); i=j; continue
        if cmd.startswith('$(',i) or cmd.startswith('<(',i) or cmd.startswith('>(',i): push(); stack.append('p'); i+=2; continue
        if ch=='(': push(); stack.append('p'); i+=1; continue
        if ch==')':
            push(); t=stack.pop() if stack else 'p'
            if t=='dq': cur.append('\x01"'); q='"'
            i+=1; continue
        if ch=='`':
            push()
            if stack and stack[-1]=='bq': stack.pop(); cur.append('\x01"'); q='"'
            i+=1; continue
        if cmd.startswith('&&',i) or cmd.startswith('||',i) or cmd.startswith(';;',i): push(); i+=2; continue
        if cmd.startswith('>&',i) or cmd.startswith('&>',i) or cmd.startswith('|&',i) or (ch=='&' and i>0 and cmd[i-1]=='>'):
            cur.append(ch); i+=1; continue
        if ch in ';|\n&': push(); i+=1; continue
        cur.append(ch); i+=1
    push()
    return [s.strip() for s in segs if s.strip() and s.strip()!='""']
REDIR=re.compile(r'(?<![<>&\d])(?:\d|&)?>>?\s*(?!&)([^\s;|&)]+)')
def seg_ro(seg):
    # heredoc feeding an interpreter handled by first word; redirections
    for m in REDIR.finditer(re.sub(r"'[^']*'|\"[^\"]*\"",lambda mm:mm.group(0).replace('>','\u203a'),seg)):
        tgt=m.group(1).strip('"\'')
        if tgt not in('/dev/null','/dev/stderr','/dev/stdout'): return False,'redirect'
    if seg.startswith('\x01'): return True,''
    try: toks=shlex.split(seg,posix=True)
    except Exception: return False,'parse'
    toks=[t for t in toks if not re.match(r'^(\d|&)?[<>]',t)]
    # strip keywords, assignments, wrappers
    if toks and toks[0] in('for','select','case'): return True,''
    while toks:
        t=toks[0]
        if t in KEYWORDS: toks=toks[1:]; continue
        if re.fullmatch(r'[A-Za-z_][A-Za-z0-9_]*(\[[^\]]*\])?\+?=.*',t,re.S): toks=toks[1:]; continue
        if t in WRAP:
            toks=toks[1:]
            while toks and (toks[0].startswith('-') or re.fullmatch(r'[\d.]+[smhd]?',toks[0]) or re.fullmatch(r'[A-Za-z_]\w*=.*',toks[0])): toks=toks[1:]
            continue
        break
    if not toks: return True,''
    c=toks[0].split('/')[-1]; a=toks[1:]
    if c=='for' or toks[0].startswith('#'): return True,''
    if c in RO: return True,''
    if c=='find': return (not any(x in('-delete','-exec','-execdir','-ok','-fprint','-fprintf','-fls') for x in a)) or all(x in RO for x in [a[i+1].split('/')[-1] for i,x in enumerate(a[:-1]) if x in('-exec','-execdir')] ) and '-delete' not in a, 'find'
    if c=='sed': return (not any(re.fullmatch(r'-[a-zA-Z]*i.*|--in-place.*',x) for x in a)),'sed -i'
    if c in('awk','gawk','mawk'): return ('>' not in seg.replace('>=','') and 'system(' not in seg),'awk'
    if c=='xargs':
        rest=[x for x in a if not x.startswith('-')]
        # skip option args crudely
        while rest and re.fullmatch(r'\d+|\{\}|%',rest[0]): rest=rest[1:]
        return (seg_ro(' '.join(shlex.quote(x) for x in rest))[0] if rest else True),'xargs'
    if c=='git':
        a2=list(a)
        while a2 and a2[0].startswith('-'):
            a2=a2[2:] if a2[0] in('-C','-c','--git-dir','--work-tree') else a2[1:]
        if not a2: return True,''
        s=a2[0]; r=a2[1:]
        if s in GIT_RO: return True,''
        if s=='branch': return (not r or all(x.startswith('-') and x not in('-d','-D','-m','-M','-f','--delete','--move','-c','-C','-u') and not x.startswith('--set-upstream') or x in ('--list',) for x in r) or (r and r[0] in('--list','-l','-a','-r','-v','-vv','--show-current','--contains','--merged','--no-merged','--format'))),'git branch'
        if s=='remote': return (not r or r[0] in('-v','show','get-url')),'git remote'
        if s=='config': return (any(x in('--get','--get-all','--list','-l','--get-regexp') for x in r) or len([x for x in r if not x.startswith('-')])<=1),'git config'
        if s=='worktree': return (bool(r) and r[0]=='list'),'git worktree'
        if s=='stash': return (bool(r) and r[0] in('list','show')),'git stash'
        if s=='tag': return (not r or r[0] in('-l','--list','-n','--contains','--points-at')),'git tag'
        return False,'git '+s
    if c=='gh':
        if len(a)>=2 and (a[0],a[1]) in GH_RO: return True,''
        if a and a[0]=='api': return (not any(x in('-X','--method','-f','-F','--field','--raw-field','--input') for x in a) or any(a[i+1].upper()=='GET' for i,x in enumerate(a[:-1]) if x in('-X','--method')) and not any(x in('--input',) for x in a)),'gh api'
        return False,'gh'
    if c=='docker':
        if a and a[0] in DOCKER_RO: return True,''
        if len(a)>=2 and a[0]=='compose':
            rest=[x for x in a[1:] if not x.startswith('-')]
            return (bool(rest) and rest[-1 if False else 0] in('ps','logs','config','ls','images','top','version') or any(x in('ps','logs','config','images','top') for x in a)),'docker compose'
        return False,'docker'
    if c=='systemctl':
        rest=[x for x in a if not x.startswith('-')]
        return (bool(rest) and rest[0] in SYSTEMCTL_RO),'systemctl'
    if c=='curl':
        bad=False
        for i,x in enumerate(a):
            if x in('-X','--request') and i+1<len(a) and a[i+1].upper() not in('GET','HEAD'): bad=True
            if re.fullmatch(r'-X(?!GET|HEAD)\w+',x): bad=True
            if x in('-d','--data','--data-raw','--data-binary','--data-urlencode','-F','--form','-T','--upload-file','-O','--remote-name','--json') or x.startswith('--data') or re.fullmatch(r'-d.+',x): bad=True
            if x in('-o','--output') and i+1<len(a) and a[i+1]!='/dev/null': bad=True
            if re.fullmatch(r'-[a-zA-Z]*o',x) and i+1<len(a) and a[i+1]!='/dev/null' and x!='-o': bad=True
        return (not bad),'curl'
    if c=='sqlite3': return ('-readonly' in a or 'mode=ro' in seg),'sqlite3'
    if c in('npm','pnpm','yarn'): return (bool(a) and a[0] in('view','ls','list','why','outdated','info','root','bin','config','--version','-v','whoami','prefix')),c
    if c in('node','python','python3','pi','vp','loom-deploy','tsc','bun','deno','pip','pip3','uv'):
        return (any(x in('--version','-V','-v','--help','-h') for x in a[:1]) or (c=='loom-deploy' and a[:1]==['status']) or (c in('pip','pip3') and a[:1] in(['list'],['show'],['freeze']))),c
    if c=='tar': return (bool(a) and re.match(r'-?[a-zA-Z]*t',a[0]) is not None and 'x' not in a[0] and 'c' not in a[0]),'tar'
    if c=='unzip': return ('-l' in a or '-p' in a),'unzip'
    if c=='crontab': return a[:1]==['-l'],'crontab'
    if c=='tee': return all(x in('/dev/null','/dev/stderr') or x.startswith('-') for x in a),'tee'
    if c=='kill': return a[:1]==['-0'],'kill'
    if c=='set': return True,''
    if c in('source','.'): return False,'source'
    return False,c
def bash_readonly(cmd):
    if not isinstance(cmd,str): return False,'nocmd'
    # heredoc bodies: drop them unless feeding an interpreter (the first-word check covers that)
    body=re.sub(r"<<-?\s*(['\"]?)(\w+)\1[^\n]*\n.*?\n\s*\2\b",lambda m:m.group(0).split('\n')[0].split('<<')[0] if True else '',cmd,flags=re.S)
    for seg in split_segments(body):
        ok,why=seg_ro(seg)
        if not ok: return False,why
    return True,''


# ---------------------------------------------------------------- failures, by shape

def nm(c):
    return c["name"].replace(T3, "")


# Hand review of the 27 Dec 2026 baseline, keyed by a message's first tool-call id.
# Candidates the detector raises that are not ordering failures:
HAND_NOT_A_FAILURE = {"toolu_01DXjYje167K9VZ3L9m2oW52", "toolu_01H2sQjM2Pg1bWAU4F96SyDC", "toolu_017T1tZmSaX1wWJzrVsoHzFy"}
# bash-then-bash failures whose error names no path (index of the failed call, of its cause):
HAND_BASH_BASH = {"toolu_01FXsbtWeeSdB89F573FzPU4": (3, 0), "toolu_018knHJr9vogfXCgwaptbcwx": (1, 0),
                  "toolu_018z7DdJRsffTrCPUTRMt2ET": (1, 0)}
# write/edit-then-bash failures whose error names no path:
HAND_WRITE_BASH = {"toolu_014DR8JDsvGadnYFTCuAABoH", "toolu_01DoKcXFEcRZZdfSfCkyAURJ"}

MISSING = re.compile(r"(?:cannot access|cannot stat|can't open file|cannot open|No such file or directory|ENOENT|"
                     r"Cannot find module|not found|does not exist|No module named)", re.I)
PATHTOK = re.compile(r"[\w.@+~\-/]*[\w@+~\-]+\.[A-Za-z0-9]{1,6}\b|/[\w.@+~\-/]{4,}")
JOB_MISSING = re.compile(r"No such file|can't open file|Cannot find module|ENOENT")
JOB_AT_ONCE = re.compile(r"\(exit 12[67]\) after [012] s\b")


def _reread_ok(row, path):
    for msg in row["next"]:
        for c in msg:
            if c["name"] == "read" and c["key"] == path[:400]:
                return c["err"] is False
    return None


def find_failures(rows):
    """One dict per failed later call: ri, k (failed), cause (earlier call), shape, fix (ordering fixes it)."""
    F, review = [], []
    for ri, r in enumerate(rows):
        calls = r["calls"]
        names = [nm(c) for c in calls]
        first = calls[0]["id"]
        for k, c in enumerate(calls):
            if not k:
                continue
            h = c.get("head") or ""
            t = h + "\n" + (c.get("tail") or "")
            n = names[k]
            if n == "read" and c.get("err") and "ENOENT" in h:
                p = c["args"].get("path") or ""
                b = os.path.basename(p.rstrip("/"))
                stem, d = os.path.splitext(b)[0], os.path.basename(os.path.dirname(p))
                cand = [j for j in range(k) if names[j] in ("bash", "bg_start")]
                cmd = lambda j: calls[j]["args"].get("command", "")
                named = [j for j in cand if b and (b in cmd(j) or (len(stem) > 3 and stem in cmd(j)) or (len(d) > 3 and d in cmd(j)))]
                ok = _reread_ok(r, p)
                if not cand or not (named or ok):
                    continue
                if not ok and not [j for j in named if b in cmd(j)]:
                    continue
                pool = named or cand
                bashes = [j for j in pool if names[j] == "bash"]
                changers = [j for j in bashes if not bash_readonly(cmd(j))[0]]
                cause = (changers or bashes or pool)[-1]
                job = names[cause] != "bash"
                F.append(dict(ri=ri, k=k, cause=cause, fix=not job, confirmed=bool(ok),
                              shape="bg_start, then a read of the job's output" if job else "bash makes a file, read opens it"))
            elif n == "bash" and c.get("err"):
                if first in HAND_BASH_BASH and HAND_BASH_BASH[first][0] == k:
                    F.append(dict(ri=ri, k=k, cause=HAND_BASH_BASH[first][1], fix=True, shape="bash, then a bash using its output"))
                    continue
                if first in HAND_WRITE_BASH:
                    F.append(dict(ri=ri, k=k, cause=0, fix=True, shape="write or edit, then bash"))
                    continue
                toks = set()
                for line in t.split("\n"):
                    if MISSING.search(line):
                        for m in PATHTOK.findall(line):
                            bb = os.path.basename(m.rstrip("/"))
                            if len(bb) > 3:
                                toks.add(bb)
                hit = None
                for j, e in enumerate(calls[:k]):
                    a = e["args"]
                    src = a.get("command", "") if e["name"] in ("bash", "bg_start") else a.get("path", "") if e["name"] in ("write", "edit") else ""
                    if e["name"] == "bash" and bash_readonly(src)[0]:
                        continue
                    if any(bb in src for bb in toks):
                        hit = j
                        break
                if hit is not None and first not in HAND_NOT_A_FAILURE:
                    F.append(dict(ri=ri, k=k, cause=hit, fix=True,
                                  shape="bash, then a bash using its output" if names[hit] == "bash" else "write or edit, then bash"))
                    review.append((r["ts"], first, k))
            elif n == "bg_start":
                # The job failed at once because what it runs was not there yet: it exited 126/127
                # within two seconds, or its output names a missing path that both this command and
                # an earlier call of the message name.
                out = " ".join(r["jobs"].get(c["id"]) or [])
                cmd = c["args"].get("command", "")
                earlier = [j for j in range(k) if names[j] in ("write", "edit")
                           or (names[j] == "bash" and not bash_readonly(calls[j]["args"].get("command"))[0])]
                src = lambda j: calls[j]["args"].get("command") or calls[j]["args"].get("path") or ""
                cause = None
                if earlier and JOB_AT_ONCE.search(out):
                    cause = earlier[-1]
                elif earlier:
                    for line in out.split("\n"):
                        if not JOB_MISSING.search(line):
                            continue
                        for m in PATHTOK.findall(line):
                            bb = os.path.basename(m.rstrip("/"))
                            hit = [j for j in earlier if len(bb) > 3 and bb in cmd and bb in src(j)]
                            if hit:
                                cause = hit[-1]
                if cause is not None:
                    F.append(dict(ri=ri, k=k, cause=cause, fix=True, shape="bash writes a script, bg_start runs it"))
            elif n == "html_preview" and c.get("err") and ("not a readable" in h or "does not exist" in h):
                cand = [j for j in range(k) if names[j] in ("bash", "write", "edit")]
                if cand:
                    F.append(dict(ri=ri, k=k, cause=cand[-1], fix=True, shape="bash writes a page, html_preview opens it"))
            elif n == "workstream_prompt" and c.get("err") and "is done" in h:
                cand = [j for j in range(k) if names[j] == "workstream_set_outcome" and calls[j]["args"].get("threadId") == c["args"].get("threadId")]
                if cand:
                    F.append(dict(ri=ri, k=k, cause=cand[-1], fix=True, shape="Loom tool, then a Loom tool that needs it"))
            elif n == "workstream_brief" and c.get("err") and "No direct child" in h:
                cand = [j for j in range(k) if names[j] in ("workstream_scaffold", "workstream_spawn")]
                if cand:
                    F.append(dict(ri=ri, k=k, cause=cand[-1], fix=True, shape="Loom tool, then a Loom tool that needs it"))
            elif n == "workstream_spawn" and c.get("err") and "not a live sibling" in h:
                cand = [j for j in range(k) if names[j] == "workstream_spawn"]
                if cand:
                    made_up = "PLACEHOLDER" in h
                    F.append(dict(ri=ri, k=k, cause=cand[-1], fix=not made_up,
                                  shape="a call needs a value only the earlier result holds" if made_up else "Loom tool, then a Loom tool that needs it"))
            elif n.startswith("preview_") and c.get("err") and "No active preview tab" in h and "preview_open" in names[:k]:
                F.append(dict(ri=ri, k=k, cause=names.index("preview_open"), fix=True, shape="Loom tool, then a Loom tool that needs it"))
            elif n == "bg_wait" and c.get("err") and "No job" in h and "bg_start" in names[:k]:
                F.append(dict(ri=ri, k=k, cause=max(j for j in range(k) if names[j] == "bg_start"), fix=False, adopt=True,
                              shape="a call needs a value only the earlier result holds"))
            elif n == "preview_act" and c.get("err") and "stale" in h and any(x.startswith("preview_") for x in names[:k]):
                F.append(dict(ri=ri, k=k, cause=k - 1, fix=False, shape="a call needs a value only the earlier result holds"))
    return F, review


# ---------------------------------------------------------------- the waiting rule as built

# t3-code tools the server marks read-only (annotations.readOnlyHint), as of 27 Dec 2026. In the
# build the bridge reports the hint at run time; this copy exists only for the replay.
LOOKUPS = set("""workstream_list consult_thread thread_search goal_task_list linked_consult_thread linked_thread_search
list_scheduled_tasks ci_logs list_issues list_thread_issues list_thread_pull_requests orchestrator_capabilities
pull_request_list pull_request_read read_issue read_pull_request_guide t3_background_wait t3_environment_links
t3_environment_read t3_mcp_servers_read t3_project_list t3_project_read t3_theme_read t3_thread_list t3_thread_search
t3_thread_wait t3_widget_list t3_worktree_list t3_worktree_status""".split())


def klass(c):
    raw, n = c["name"], nm(c)
    if n in ("bash", "powershell"):
        return "shell"
    if n in ("write", "edit"):
        return "write"
    if n == "bg_start":
        return "job"
    if n in ("read", "grep", "find", "ls", "html_preview", "html_render"):
        return "look"
    if n in ("bg_wait", "tool_search", "codemode"):
        return "free"
    if raw.startswith(T3) or raw.startswith("mcp__t3_code__"):
        if n.startswith("preview_") or n.startswith("t3_preview_"):
            return "browser"
        if n.startswith("device_"):
            return "device"
        return "free" if n in LOOKUPS else "action"
    return "free"


def waits_for(calls):
    """For each call, the indices of the earlier calls it waits for: the rule as built (WAITS_FOR in toolOrdering.ts)."""
    K = [klass(c) for c in calls]
    D = [set() for _ in calls]
    for i, c in enumerate(calls):
        ki = K[i]
        if ki == "free":
            # Decided: a bg_wait whose id is no job's takes the nearest earlier bg_start.
            if nm(c) == "bg_wait" and c.get("err") and "No job" in (c.get("head") or ""):
                starts = [j for j in range(i) if K[j] == "job"]
                if starts:
                    D[i].add(starts[-1])
            continue
        for j in range(i):
            kj = K[j]
            if ki == "shell":
                if kj == "write":
                    D[i].add(j)
                continue
            if kj in ("write", "job") or (kj == "shell" and ki != "action"):
                D[i].add(j)
            elif ki in ("browser", "device") and kj == ki:
                D[i].add(j)
            elif ki == "action" and kj == "action":
                both_notify = nm(c) == "notify_thread" and nm(calls[j]) == "notify_thread"
                if not (both_notify and c["args"].get("threadId") != calls[j]["args"].get("threadId")):
                    D[i].add(j)
    return D


def finish_times(calls, D):
    start, end = [], []
    for i, c in enumerate(calls):
        s = max([end[j] for j in D[i]], default=0.0)
        d = (c.get("dur") or 0) / 1000
        end.append(max(d, s) if nm(c) == "bg_wait" else s + d)  # a wait returns when its job ends
        start.append(s)
    return start, end


def reaches(D, i, j):
    todo, seen = [i], set()
    while todo:
        x = todo.pop()
        for y in D[x]:
            if y == j:
                return True
            if y not in seen:
                seen.add(y)
                todo.append(y)
    return False


SLEEP = re.compile(r"\s*(?:cd [^;&\n]+(?:;|&&)\s*)?sleep (\d+(?:\.\d+)?)\s*(?:;|&&)")


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--sessions", default=os.path.expanduser("~/.pi/agent/sessions"))
    ap.add_argument("--since", default="", help="ISO timestamp (UTC), inclusive")
    ap.add_argument("--until", default="", help="ISO timestamp (UTC), inclusive")
    ap.add_argument("--rows-out", default="", help="write the compact rows here (private content)")
    ap.add_argument("--new-sessions", action="store_true", help="only sessions created at or after --since")
    ap.add_argument("--list", action="store_true", help="print each failed call: time, session file, shape")
    a = ap.parse_args()
    if a.new_sessions and not a.since:
        ap.error("--new-sessions needs --since")
    rows, stats = read_sessions(a.sessions, a.since, a.until, a.new_sessions)
    if a.rows_out:
        with open(a.rows_out, "w") as fh:
            for r in rows:
                fh.write(json.dumps(r) + "\n")
    if not rows:
        print("no messages with two or more tool calls in range")
        return
    days = max(1, len({r["ts"][:10] for r in rows}))
    print("range: %s .. %s (%d days with data)" % (min(r["ts"] for r in rows)[:16], max(r["ts"] for r in rows)[:16], days))
    print("messages with tool calls: %d; with two or more: %d (%.1f%%)" % (
        stats["messages with tool calls"], len(rows), 100 * len(rows) / stats["messages with tool calls"]))
    for key in sorted(k for k in stats if k.endswith("|all")):
        model = key.split("|")[1]
        print("  %-22s %6d  two or more: %5d (%.0f%%)" % (model, stats[key], stats["model|%s|multi" % model],
                                                           100 * stats["model|%s|multi" % model] / stats[key]))

    F, review = find_failures(rows)
    by, msgs = collections.Counter(), collections.defaultdict(set)
    for f in F:
        by[f["shape"]] += 1
        msgs[f["shape"]].add(f["ri"])
    failed = set().union(*msgs.values()) if msgs else set()
    print("\nfailed later calls by shape (calls / messages / per 100 multi-call messages):")
    for s, v in by.most_common():
        print("  %-52s %4d %4d %6.2f" % (s, v, len(msgs[s]), 100 * v / len(rows)))
    print("  total: %d failed calls in %d messages (%.1f%% of multi-call messages)" % (len(F), len(failed), 100 * len(failed) / len(rows)))
    if a.list:
        for f in F:
            r = rows[f["ri"]]
            print("    %s  %s  call %d  %s" % (r["ts"][:19], r["f"], f["k"] + 1, f["shape"]))
    # Everything up to the baseline cutoff was read by hand on 27 Dec 2026.
    fresh = [x for x in review if x[0] > "2026-12-27T07:17:30"]
    if fresh:
        print("  bash-then-bash counted from error text alone, not yet read by hand (%d; time, first call id, index):" % len(fresh))
        for x in fresh:
            print("    ", x)

    guards, secs = 0, 0.0
    for r in rows:
        for k, c in enumerate(r["calls"]):
            if k and c["name"] in ("bash", "bg_start"):
                m = SLEEP.match(c["args"].get("command", ""))
                if m and any(e["name"] in ("bash", "bg_start", "write", "edit") for e in r["calls"][:k]):
                    guards += 1
                    secs += float(m.group(1))
    print("\nlater bash/bg_start calls that open with `sleep N`: %d (%.1f per 100 multi-call messages), %.0f min of sleeps" % (
        guards, 100 * guards / len(rows), secs / 60))

    prevented = collections.Counter()
    added, held, late = [], 0, collections.Counter()
    for f in F:
        if (f["fix"] or f.get("adopt")) and reaches(waits_for(rows[f["ri"]]["calls"]), f["k"], f["cause"]):
            prevented[f["shape"]] += 1
    for r in rows:
        D = waits_for(r["calls"])
        s, e = finish_times(r["calls"], D)
        _, e0 = finish_times(r["calls"], [set() for _ in r["calls"]])
        added.append(max(e) - max(e0))
        held += any(D)
        for i, c in enumerate(r["calls"]):
            if s[i] > 60 and klass(c) in ("job", "action"):
                late[nm(c)] += 1
    xs = sorted(added)
    print("\nreplay of the rule as built over the recorded durations:")
    print("  prevents %d of %d failed calls (%.0f%%): %s" % (sum(prevented.values()), len(F), 100 * sum(prevented.values()) / max(1, len(F)), dict(prevented)))
    print("  messages with a held call: %.0f%%; slowed by over 1 s: %d (%.1f%%); over 10 s: %d; over 60 s: %d" % (
        100 * held / len(rows), sum(x > 1 for x in xs), 100 * sum(x > 1 for x in xs) / len(rows), sum(x > 10 for x in xs), sum(x > 60 for x in xs)))
    print("  time added: %.1f min in total, %.1f min a day; worst message +%.0f s" % (sum(xs) / 60, sum(xs) / 60 / days, xs[-1]))
    print("  calls that would have started over a minute later:", dict(late.most_common(8)))


if __name__ == "__main__":
    main()
