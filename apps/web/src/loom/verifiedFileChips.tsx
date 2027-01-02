import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import {
  needsWorkspaceBasenameLookup,
  stripRepeatedWorkspacePrefix,
} from "@t3tools/client-runtime/workspace-basename-lookup";
import type { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import { useNavigate } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { FileTagChipContent, ThreadTagChipContent } from "~/components/chat/FileTagChip";
import { ContextChip } from "~/components/ContextChip";
import {
  refreshPathExistence,
  revalidatePathExistence,
  usePathExistence,
  type PathExistence,
} from "~/components/chat/usePathExistence";
import { useTheme } from "~/hooks/useTheme";
import { stackedThreadToast, toastManager } from "~/components/ui/toast";
import { SharedTooltipTrigger } from "~/components/ui/shared-tooltip";
import { cn } from "~/lib/utils";
import {
  resolveInlineCodeFileLinkMeta,
  resolveMarkdownFileLinkMeta,
  type MarkdownFileLinkMeta,
} from "~/markdown-links";
import { basenameOfPath } from "~/pierre-icons";
import { useThreadShell } from "~/state/entities";
import { buildThreadRouteParams } from "~/threadRoutes";

import { extractMessagePathCandidates } from "./chatPathScan";
import {
  collectMessageDirectoryBases,
  locatedFileStore,
  locateFileKey,
  selectUnanchoredBinding,
  unanchoredCandidates,
  unanchoredLocateReference,
} from "./unanchoredFileReferences";

/**
 * Loom's seam over upstream's `fileLinkChip`: a chip whose file the server reports
 * gone renders "missing"; an unverified path keeps upstream's chip so nothing
 * flickers. The click re-stats inside the store's TTL window, and hovering a
 * missing chip marks it due so a file that came back recovers at once.
 */
export type FileLinkChipRenderer = (
  fileLinkMeta: MarkdownFileLinkMeta,
  copyMarkdown: string,
  spoken: boolean,
  mediaSource?: string,
  linkLabel?: ReactNode,
) => ReactNode;

const MISSING_CHIP_CLASS_NAME =
  "chat-markdown-file-link opacity-70 line-through decoration-muted-foreground/60";
const MISSING_CHIP_TITLE = "Missing (moved or deleted?)";

function MissingFileChip(props: {
  environmentId: EnvironmentId | null;
  meta: MarkdownFileLinkMeta;
  copyMarkdown: string;
}) {
  const { resolvedTheme } = useTheme();
  const { environmentId, meta } = props;
  // The way back: a file that returns is otherwise only noticed at the store's
  // TTL, and hovering is exactly what a human does when they doubt this chip.
  const recheck = () => {
    if (environmentId !== null) revalidatePathExistence(environmentId, meta.filePath);
  };
  return (
    <SharedTooltipTrigger
      side="top"
      className="max-w-[min(40rem,calc(100vw-2rem))]"
      label={
        <>
          <div className="font-mono leading-tight wrap-anywhere">{props.meta.targetPath}</div>
          <div className="mt-0.5">{MISSING_CHIP_TITLE}</div>
        </>
      }
      render={
        <ContextChip
          kind="mention"
          className={cn(MISSING_CHIP_CLASS_NAME, "select-text")}
          data-markdown-copy={props.copyMarkdown}
          data-file-missing="true"
          aria-label={`${props.meta.basename}: ${MISSING_CHIP_TITLE}`}
          onPointerEnter={recheck}
        >
          <FileTagChipContent
            path={props.meta.filePath}
            label={`${props.meta.basename} · missing?`}
            theme={resolvedTheme}
          />
        </ContextChip>
      }
    />
  );
}

/**
 * Upstream re-resolves this link at open (a bare name, or a repository-relative path in a
 * subfolder project), so the literal path's absence is not a verdict and Loom skips its checks.
 */
export function upstreamResolvesAtOpen(meta: MarkdownFileLinkMeta, cwd: string | undefined) {
  const lookup = meta.workspaceLookupPath;
  return (
    lookup !== null &&
    cwd !== undefined &&
    (needsWorkspaceBasenameLookup(lookup) || stripRepeatedWorkspacePrefix(lookup, cwd) !== null)
  );
}

/**
 * `false` means do not open: the store now holds `exists: false` and the toast
 * says why. An unverifiable path (no environment, failed stat) opens, because an
 * unhealthy RPC must not block a working link.
 */
export async function verifyChipTargetBeforeOpen(
  environmentId: EnvironmentId | null,
  filePath: string,
): Promise<boolean> {
  if (environmentId === null) return true;
  const existence = await refreshPathExistence(environmentId, filePath);
  if (existence?.exists !== false) return true;
  toastManager.add(
    stackedThreadToast({
      type: "error",
      title: `${basenameOfPath(filePath)} has moved or been deleted`,
      description: `${filePath} is no longer there. It existed when this was written.`,
    }),
  );
  return false;
}

/**
 * Each chip subscribes to its own path so a late result repaints the chip, not
 * the hosting message. Registration is ref-counted and stats are batched per
 * environment, so N chips cost one RPC.
 */
function VerifiedFileChip(props: {
  environmentId: EnvironmentId | null;
  cwd: string | undefined;
  meta: MarkdownFileLinkMeta;
  copyMarkdown: string;
  spoken: boolean;
  mediaSource?: string | undefined;
  linkLabel?: ReactNode;
  renderChip: FileLinkChipRenderer;
}) {
  const paths = upstreamResolvesAtOpen(props.meta, props.cwd) ? [] : [props.meta.filePath];
  const lookupExistence = usePathExistence(props.environmentId, paths);
  return lookupExistence(props.meta.filePath)?.exists === false ? (
    <MissingFileChip
      environmentId={props.environmentId}
      meta={props.meta}
      copyMarkdown={props.copyMarkdown}
    />
  ) : (
    props.renderChip(
      props.meta,
      props.copyMarkdown,
      props.spoken,
      props.mediaSource,
      props.linkLabel,
    )
  );
}

/**
 * Wraps upstream's chip renderer so every chip it renders stays verified. A
 * plain factory: the calling component's compiler cache keeps its identity.
 */
export function makeVerifiedFileLinkChip(input: {
  environmentId: EnvironmentId | null;
  cwd: string | undefined;
  renderChip: FileLinkChipRenderer;
}): FileLinkChipRenderer {
  const { environmentId, cwd, renderChip } = input;
  return (fileLinkMeta, copyMarkdown, spoken, mediaSource, linkLabel) => (
    <VerifiedFileChip
      environmentId={environmentId}
      cwd={cwd}
      meta={fileLinkMeta}
      copyMarkdown={copyMarkdown}
      spoken={spoken}
      mediaSource={mediaSource}
      linkLabel={linkLabel}
      renderChip={renderChip}
    />
  );
}

/**
 * One unanchored inline-code span: plain code until a candidate or the index
 * confirms a file, then upstream's chip. All lookups are issued together so the
 * chip costs one coalesced round of RPCs, not a chain.
 */
function UnanchoredFileChip(props: {
  environmentId: EnvironmentId | null;
  span: string;
  rootMeta: MarkdownFileLinkMeta;
  directoryBases: readonly string[];
  cwd: string | undefined;
  renderChip: FileLinkChipRenderer;
  fallback: ReactNode;
}) {
  const { environmentId, span, rootMeta, directoryBases, cwd } = props;
  const candidates = unanchoredCandidates(span, rootMeta, directoryBases, cwd);
  const locateKey = cwd ? locateFileKey(cwd, unanchoredLocateReference(span)) : null;
  const lookupLocated = locatedFileStore.useLookup(environmentId, locateKey ? [locateKey] : []);
  const located = locateKey ? lookupLocated(locateKey) : null;
  // The index's answer is also stat'd so a file deleted since it was indexed
  // drops back to plain code; the binding does not wait on that stat.
  const lookupExistence = usePathExistence(environmentId, [
    ...candidates.map(({ base, path }) => base ?? path),
    ...(located ? [located] : []),
  ]);
  // A guess under a named path is stat'd only once that path is a confirmed directory.
  usePathExistence(
    environmentId,
    candidates.flatMap(({ base, path }) =>
      base !== null && lookupExistence(base)?.isDirectory ? [path] : [],
    ),
  );
  // No connected environment (the `/preview` harness): nothing can be
  // verified, so the syntactic resolution renders as before.
  const meta =
    environmentId === null
      ? rootMeta
      : selectUnanchoredBinding({ candidates, lookupExistence, located, span, cwd });
  return meta ? props.renderChip(meta, `\`${span}\``, true, meta.filePath) : props.fallback;
}

/**
 * The directories one message names, as a content key: a string keeps the renderer below (and so
 * every span) unchanged until the directories themselves change. `sourcesKey` is ChatMarkdown's
 * list of the message's link targets and code spans.
 */
export function messageDirectoryBasesKey(
  sourcesKey: string,
  cwd: string | undefined,
  baseDir: string | undefined,
  homeDirectory: string | undefined,
): string {
  const [hrefs, spans] = JSON.parse(sourcesKey) as [string[], string[]];
  return collectMessageDirectoryBases(
    [
      ...spans.map((span) => resolveInlineCodeFileLinkMeta(span, cwd, baseDir, homeDirectory)),
      ...hrefs.map((href) => resolveMarkdownFileLinkMeta(href, cwd, baseDir, homeDirectory)),
    ].filter((meta) => meta !== null),
  ).join("\n");
}

/**
 * Renderer for unanchored inline-code spans, bound to one message's directory
 * bases (`messageDirectoryBasesKey`). `renderChip` is upstream's unverified
 * chip — this path is already verified, and an unanchored guess must never
 * render "missing?". A plain factory, like `makeVerifiedFileLinkChip`.
 */
export function makeUnanchoredInlineCodeChip(input: {
  environmentId: EnvironmentId | null;
  cwd: string | undefined;
  basesKey: string;
  renderChip: FileLinkChipRenderer;
}): (span: string, rootMeta: MarkdownFileLinkMeta, fallback: ReactNode) => ReactNode {
  const { environmentId, cwd, basesKey, renderChip } = input;
  const directoryBases = basesKey ? basesKey.split("\n") : [];
  return (span, rootMeta, fallback) => (
    <UnanchoredFileChip
      environmentId={environmentId}
      span={span}
      rootMeta={rootMeta}
      directoryBases={directoryBases}
      cwd={cwd}
      renderChip={renderChip}
      fallback={fallback}
    />
  );
}

export interface ScannedPaths {
  /** Syntactic resolution only — says nothing about whether the file is there. */
  readonly resolveMeta: (rawPath: string) => MarkdownFileLinkMeta | null;
  /** Resolution plus verification; null unless the server confirms a file. */
  readonly resolveVerified: (rawPath: string) => MarkdownFileLinkMeta | null;
}

/**
 * With no connected environment (the `/preview` harness) nothing can be
 * verified, so a hit is linkable on the syntactic gate alone. Otherwise only a
 * confirmed regular file is: a directory is not, because the link opens the file
 * viewer.
 */
function isLinkableTarget(
  environmentId: EnvironmentId | null,
  existence: PathExistence | undefined,
): boolean {
  return environmentId === null || (existence?.exists === true && !existence.isDirectory);
}

/**
 * Per-hit verification for a leaf that rendered one scanned path. It subscribes
 * to the stat store itself rather than reading a resolver handed down from its
 * host: a path drawn as plain text has to upgrade to a link the moment
 * verification lands, and the host has no reason to re-render just then.
 */
export function useVerifiedScannedPath(
  environmentId: EnvironmentId | null,
  meta: MarkdownFileLinkMeta | null,
): MarkdownFileLinkMeta | null {
  const paths = meta ? [meta.filePath] : [];
  const lookupExistence = usePathExistence(environmentId, paths);
  return meta && isLinkableTarget(environmentId, lookupExistence(meta.filePath)) ? meta : null;
}

/** One cache per (cwd, baseDir): the compiler re-creates it only when either changes. */
function cachedMetaResolver(cwd: string | undefined, baseDir: string | undefined) {
  const cache = new Map<string, MarkdownFileLinkMeta | null>();
  return (rawPath: string) => {
    const cached = cache.get(rawPath);
    if (cached !== undefined) return cached;
    const meta = resolveInlineCodeFileLinkMeta(rawPath, cwd, baseDir);
    cache.set(rawPath, meta);
    return meta;
  };
}

/**
 * Resolver for the loose prose and fenced-block path scanners: the opposite
 * polarity to {@link makeVerifiedFileLinkChip}, since a scanned substring is a
 * guess and becomes clickable only once the server confirms a file. Scanning is
 * deferred while streaming; with no environment, hits pass on syntax alone.
 */
export function useScannedPathTargets(input: {
  environmentId: EnvironmentId | null;
  text: string;
  cwd: string | undefined;
  baseDir: string | undefined;
  isStreaming: boolean;
}): ScannedPaths {
  const { environmentId, cwd, baseDir, isStreaming, text } = input;
  const resolveMeta = cachedMetaResolver(cwd, baseDir);
  const paths = isStreaming
    ? []
    : [
        ...new Set(
          extractMessagePathCandidates(text).flatMap((candidate) => {
            const meta = resolveMeta(candidate);
            return meta ? [meta.filePath] : [];
          }),
        ),
      ];
  const lookupExistence = usePathExistence(environmentId, paths);
  return {
    resolveMeta,
    resolveVerified: (rawPath: string) => {
      const meta = resolveMeta(rawPath);
      return meta && isLinkableTarget(environmentId, lookupExistence(meta.filePath)) ? meta : null;
    },
  };
}

/**
 * Thread chip for Loom's workstream rows. It navigates whenever it has an environment: the route
 * opens a thread the shell does not hold (an older settled or archived one), so only the title and
 * tooltip depend on the shell. With no environment nothing was looked up, hence other copy.
 */
const UNLOADED_THREAD_CHIP_TITLE =
  "Not loaded in this thread list: an older or archived thread, or one in another environment.";

const UNSCOPED_THREAD_CHIP_TITLE =
  "Not linkable here: this view is not tied to an environment, so the thread cannot be opened.";

export function ThreadLinkChip({
  label,
  threadId,
  environmentId,
}: {
  label: string;
  threadId: string;
  environmentId: EnvironmentId | null;
}) {
  const navigate = useNavigate();
  const ref =
    environmentId === null || threadId.length === 0
      ? null
      : scopeThreadRef(environmentId, threadId as ThreadId);
  const shell = useThreadShell(ref);
  if (ref === null) {
    return (
      <SharedTooltipTrigger
        side="top"
        className="max-w-[min(30rem,calc(100vw-2rem))]"
        label={UNSCOPED_THREAD_CHIP_TITLE}
        render={
          <ContextChip
            kind="neutral"
            className="cursor-help text-info-foreground opacity-70"
            aria-label={`${label}: ${UNSCOPED_THREAD_CHIP_TITLE}`}
          />
        }
      >
        <ThreadTagChipContent label={label} />
      </SharedTooltipTrigger>
    );
  }
  // The tooltip carries the thread's OWN title: the chip's label is whatever the
  // author wrote, which is often not what the thread is called.
  const tooltip = shell?.title ?? UNLOADED_THREAD_CHIP_TITLE;
  return (
    <SharedTooltipTrigger
      side="top"
      className="max-w-[min(30rem,calc(100vw-2rem))]"
      label={tooltip}
      render={
        <ContextChip
          // The app's link colour, as a prose thread mention: the glyph takes it too.
          kind="neutral"
          render={<button type="button" />}
          aria-label={shell ? `Open ${shell.title}` : `Open ${label}`}
          className={cn("text-info-foreground hover:underline", shell === null && "opacity-70")}
          onClick={() =>
            void navigate({
              to: "/$environmentId/$threadId",
              params: buildThreadRouteParams(ref),
            })
          }
        />
      }
    >
      <ThreadTagChipContent label={label} />
    </SharedTooltipTrigger>
  );
}
