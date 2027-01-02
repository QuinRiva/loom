import { isLocalEditorFileUrl } from "@t3tools/contracts/editor";
import { fileBasename, isAbsolutePath, workspaceRelativeFilePath } from "@t3tools/shared/path";
import {
  inlineCodeFilePathCandidate,
  isRelativeFilePath,
  normalizeMarkdownLinkDestination,
  parseMarkdownFileLink,
  resolveMarkdownFileLink,
} from "@t3tools/shared/markdownLinks";
import { parseFileUrlHref, splitFilePathPosition } from "@t3tools/shared/fileLinks";

import { formatWorkspaceRelativePath } from "./filePathDisplay";
import { isTerminalLinkActivation } from "@t3tools/terminal-ghostty/links";

export interface MarkdownFileLinkMeta {
  filePath: string;
  workspaceLookupPath: string | null;
  targetPath: string;
  displayPath: string;
  workspaceRelativePath: string | null;
  basename: string;
  line?: number;
  column?: number;
  endLine?: number;
}

export function shouldOpenMarkdownFileLinkInEditor(
  event: Pick<MouseEvent, "metaKey" | "ctrlKey">,
  platform?: string,
): boolean {
  return isTerminalLinkActivation(event, platform);
}

export function rewriteMarkdownFileUriHref(href: string | undefined): string | null {
  if (!href) return null;
  const normalized = normalizeMarkdownLinkDestination(href);
  const target = parseFileUrlHref(normalized);
  if (!target) return null;
  const rewritten = `${target.path}${target.hash}`;
  // Only the scheme marks some host paths, like `/nix/store/x/bin/tool`, as files.
  return parseMarkdownFileLink(rewritten) || !parseMarkdownFileLink(normalized)
    ? rewritten
    : normalized;
}

const WINDOWS_DRIVE_PATH_REGEX = /^[A-Za-z]:[\\/]/;

export function normalizeMarkdownLinkHrefKey(href: string): string {
  const normalizedHref = normalizeMarkdownLinkDestination(href);
  const rewrittenHref = rewriteMarkdownFileUriHref(normalizedHref) ?? normalizedHref;
  return WINDOWS_DRIVE_PATH_REGEX.test(rewrittenHref)
    ? rewrittenHref.replaceAll("\\", "/")
    : rewrittenHref;
}

export function isLocalEditorFileHref(href: string): boolean {
  try {
    return isLocalEditorFileUrl(new URL(href));
  } catch {
    return false;
  }
}

// Every message resolves its links and code spans more than once while rendering.
const MAX_MEMOIZED = 4_000;
const inlineCodeMetas = new Map<string, MarkdownFileLinkMeta | null>();
const linkMetas = new Map<string, MarkdownFileLinkMeta | null>();

function memoized(
  cache: Map<string, MarkdownFileLinkMeta | null>,
  key: string,
  resolve: () => MarkdownFileLinkMeta | null,
): MarkdownFileLinkMeta | null {
  const cached = cache.get(key);
  if (cached !== undefined) return cached;
  if (cache.size >= MAX_MEMOIZED) cache.clear();
  const meta = resolve();
  cache.set(key, meta);
  return meta;
}

export function resolveInlineCodeFileLinkMeta(
  codeText: string,
  cwd?: string,
  baseDir: string | undefined = cwd,
  homeDirectory?: string,
): MarkdownFileLinkMeta | null {
  return memoized(
    inlineCodeMetas,
    `${cwd ?? ""}\u0000${baseDir ?? ""}\u0000${homeDirectory ?? ""}\u0000${codeText}`,
    () => resolveInlineCodeFileLinkMetaUncached(codeText, cwd, baseDir, homeDirectory),
  );
}

/**
 * loom: applies the shared {@link isLinkablePathText} syntactic gate, then
 * resolves the span to a concrete target; everything else stays plain code.
 */
function resolveInlineCodeFileLinkMetaUncached(
  rawText: string,
  cwd: string | undefined,
  baseDir: string | undefined,
  homeDirectory: string | undefined,
): MarkdownFileLinkMeta | null {
  const trimmed = rawText.trim();
  // Windows drive/UNC paths keep their backslashes; any other backslashes are
  // relative Windows-style paths, which the downstream resolver does not
  // understand — normalize them to forward slashes.
  const text =
    WINDOWS_DRIVE_PATH_PATTERN.test(trimmed) || WINDOWS_UNC_PATH_PATTERN.test(trimmed)
      ? trimmed
      : trimmed.replaceAll("\\", "/");

  // loom: both arms below are loom's (upstream's copy of this module only
  // delegates to `inlineCodeFilePathCandidate`).
  if (!isLinkablePathText(text)) {
    // `Makefile:12` — conventional extensionless names carry no path intent of
    // their own, but the :line suffix already marked the span as a reference.
    return BARE_EXTENSIONLESS_POSITION_PATTERN.test(text) &&
      EXTENSIONLESS_FILE_NAMES.has(text.replace(POSITION_SUFFIX_PATTERN, ""))
      ? resolveMarkdownFileLinkMeta(text, cwd, baseDir)
      : null;
  }

  // loom: upstream's candidate test demands a separator or `:line`, so a bare `AGENTS.md`
  // falls through and resolves directly; ChatMarkdown keeps such an unanchored span plain code
  // until the file is confirmed (`~/loom/unanchoredFileReferences`).
  const candidate = inlineCodeFilePathCandidate(text) ?? text;
  return resolveMarkdownFileLinkMeta(
    candidate,
    cwd,
    inlineCodePathNamesFromWorkspaceRoot(candidate, cwd, baseDir) ? cwd : baseDir,
    homeDirectory,
  );
}

function basenameOfPath(path: string): string {
  // A trailing separator is a valid way to write a directory, so trim it before
  // taking the final segment. Without this the segment reads as empty and the
  // chip renders with no label at all.
  const trimmed = path.replace(/[/\\]+$/, "") || path;
  const separatorIndex = Math.max(trimmed.lastIndexOf("/"), trimmed.lastIndexOf("\\"));
  return separatorIndex >= 0 ? trimmed.slice(separatorIndex + 1) : trimmed;
}

/**
 * loom: extensions that denote a real file in a *bare* code span, so `this.state` or `os.path`
 * stay code while `package.json` and `README.md` link.
 */
const KNOWN_INLINE_FILE_EXTENSIONS = new Set([
  "astro",
  "bash",
  "bat",
  "c",
  "cc",
  "cfg",
  "cjs",
  "clj",
  "cljs",
  "conf",
  "cpp",
  "cs",
  "css",
  "csv",
  "cts",
  "cxx",
  "dart",
  "diff",
  "env",
  "erl",
  "ex",
  "exs",
  "fish",
  "go",
  "gql",
  "gradle",
  "graphql",
  "h",
  "hpp",
  "hs",
  "htm",
  "html",
  "ini",
  "java",
  "jl",
  "js",
  "jsdoc",
  "json",
  "jsonc",
  "jsx",
  "kt",
  "kts",
  "less",
  "lock",
  "log",
  "lua",
  "md",
  "mdx",
  "mjs",
  "mk",
  "mts",
  "patch",
  "php",
  "pl",
  "pm",
  "png",
  "jpg",
  "jpeg",
  "gif",
  "svg",
  "webp",
  "ico",
  "pdf",
  "properties",
  "proto",
  "ps1",
  "py",
  "pyi",
  "r",
  "rb",
  "rs",
  "sass",
  "scala",
  "scss",
  "sh",
  "sql",
  "svelte",
  "swift",
  "tf",
  "tfvars",
  "toml",
  "ts",
  "tsv",
  "tsx",
  "txt",
  "vue",
  "xml",
  "yaml",
  "yml",
  "zsh",
]);

// Characters that never appear in a plausible file reference but are common in
// inline code that is actually a snippet of source, a command, or a type.
const INLINE_CODE_NON_PATH_CHARS = /[\s`"'()<>{}[\]|*?!,;=$&^%]/;
const RELATIVE_PATH_INTENT_PATTERN = /^(~\/|\.{1,2}\/)/;

function extensionOf(basename: string): string | null {
  const dotIndex = basename.lastIndexOf(".");
  if (dotIndex <= 0 || dotIndex === basename.length - 1) return null;
  return basename.slice(dotIndex + 1).toLowerCase();
}

function hasPathSeparator(text: string): boolean {
  return text.includes("/") || text.includes("\\");
}

/**
 * loom: only clear path intent passes (a prefix, a known extension, or a separator with `:line`;
 * not `and/or` or `port:3000`), identically for every scanner: a missed link is cheap, a wrong
 * chip is noise. A separator or position suffix makes a leading hostname a URL, so those run
 * {@link looksLikeHostname}; a bare `notes.io` only chips once the file is confirmed.
 */
export function isLinkablePathText(rawText: string): boolean {
  const text = rawText.trim();
  if (text.length === 0 || INLINE_CODE_NON_PATH_CHARS.test(text)) return false;

  const isAbsolute =
    WINDOWS_DRIVE_PATH_PATTERN.test(text) ||
    WINDOWS_UNC_PATH_PATTERN.test(text) ||
    text.startsWith("/");
  const hasRelativeIntent = RELATIVE_PATH_INTENT_PATTERN.test(text);
  const { path, line } = splitFilePathPosition(text); // loom: upstream's, so `:42-64` ranges pass
  const hasPosition = line !== undefined;
  const extension = extensionOf(basenameOfPath(path));
  const hasKnownExtension = extension !== null && KNOWN_INLINE_FILE_EXTENSIONS.has(extension);

  if (
    !isAbsolute &&
    !hasRelativeIntent &&
    (hasPathSeparator(text) || hasPosition) &&
    looksLikeHostname(path.split("/")[0] ?? path, hasPosition)
  ) {
    return false;
  }

  return (
    isAbsolute ||
    hasRelativeIntent ||
    hasKnownExtension ||
    (hasPosition && (hasPathSeparator(text) || extension !== null))
  );
}

/**
 * loom: only POSIX absolute paths qualify, because the server checks with host
 * `path.isAbsolute` and would reject a Windows drive path on a POSIX host; the rest defer to
 * the editor.
 */
export function isAbsolutePreviewablePath(path: string): boolean {
  return path.startsWith("/");
}

function inlineCodePathNamesFromWorkspaceRoot(
  candidate: string,
  cwd: string | undefined,
  baseDir: string | undefined,
): boolean {
  if (!cwd || !baseDir || !isRelativeFilePath(candidate)) return false;
  if (/^(?:~|\.{1,2})\//.test(candidate)) return false;
  if (!splitFilePathPosition(candidate).path.includes("/")) return false;
  return workspaceRelativeFilePath(baseDir, cwd) !== null;
}

export function resolveMarkdownFileLinkMeta(
  href: string | undefined,
  cwd?: string,
  baseDir: string | undefined = cwd,
  homeDirectory?: string,
): MarkdownFileLinkMeta | null {
  if (href === undefined) return null;
  return memoized(
    linkMetas,
    `${cwd ?? ""}\u0000${baseDir ?? ""}\u0000${homeDirectory ?? ""}\u0000${href}`,
    () => resolveMarkdownFileLinkMetaUncached(href, cwd, baseDir, homeDirectory),
  );
}

function resolveMarkdownFileLinkMetaUncached(
  href: string | undefined,
  cwd: string | undefined,
  baseDir: string | undefined,
  homeDirectory: string | undefined,
): MarkdownFileLinkMeta | null {
  const resolved = resolveMarkdownFileLink(href, cwd, baseDir, homeDirectory);
  if (!resolved) return null;
  const {
    sourcePath,
    targetPath,
    position: { path, ...lines },
  } = resolved;
  return {
    filePath: path,
    targetPath,
    displayPath: formatWorkspaceRelativePath(targetPath, cwd),
    workspaceRelativePath: workspaceRelativeFilePath(path, cwd),
    basename: fileBasename(path),
    ...lines,
    workspaceLookupPath:
      !isAbsolutePath(sourcePath) &&
      baseDir !== undefined &&
      workspaceRelativeFilePath(baseDir, cwd) === "."
        ? sourcePath
        : null,
  };
}

const WINDOWS_DRIVE_PATH_PATTERN = /^[A-Za-z]:[\\/]/;

const WINDOWS_UNC_PATH_PATTERN = /^\\\\/;

const BARE_EXTENSIONLESS_POSITION_PATTERN = /^[A-Za-z0-9_-]+(?::\d+){1,2}$/;

// Any `Name:digits` shape also matches `error:1`, `port:3000` or a todo marker, so
// extensionless linking is limited to conventional filenames.
const EXTENSIONLESS_FILE_NAMES = new Set([
  "Makefile",
  "makefile",
  "GNUmakefile",
  "Dockerfile",
  "Containerfile",
  "Justfile",
  "justfile",
  "Rakefile",
  "Gemfile",
  "Procfile",
  "Brewfile",
  "Caddyfile",
  "Vagrantfile",
  "Jenkinsfile",
  "Podfile",
  "Fastfile",
  "BUILD",
  "WORKSPACE",
  "LICENSE",
  "LICENCE",
  "COPYING",
  "NOTICE",
  "AUTHORS",
  "CONTRIBUTORS",
  "CHANGELOG",
  "README",
  "CODEOWNERS",
]);

const POSITION_SUFFIX_PATTERN = /:\d+(?::\d+)?$/;

/** `127.0.0.1`, `localhost`, `example.com`, `1.2.3` — hosts and versions, not files. */
function looksLikeHostname(segment: string, hasPosition: boolean): boolean {
  if (segment.startsWith(".")) return false;
  const lowered = segment.toLowerCase();
  if (SINGLE_LABEL_HOSTNAMES.has(lowered)) return true;
  if (NUMERIC_DOTTED_PATTERN.test(segment)) return true;
  const labels = lowered.split(".");
  const lastLabel = labels[labels.length - 1];
  if (labels.length < 2 || lastLabel === undefined) return false;
  if (GENERIC_HOSTNAME_TLDS.has(lastLabel)) return true;
  return !hasPosition && COUNTRY_HOSTNAME_TLDS.has(lastLabel);
}

const SINGLE_LABEL_HOSTNAMES = new Set(["localhost"]);

const NUMERIC_DOTTED_PATTERN = /^\d+(?:\.\d+)+$/;

// Allowlists, not full public-suffix detection: treating every dotted first
// segment as a host would swallow real paths like `conf.d/x.conf` or
// `Makefile.in:12`. Extensions that double as filename suffixes (`sh`, `md`,
// `ts`, `rs`, `in`, ...) are deliberately absent from both sets.
const GENERIC_HOSTNAME_TLDS = new Set([
  "com",
  "net",
  "org",
  "io",
  "dev",
  "app",
  "ai",
  "co",
  "edu",
  "gov",
  "mil",
  "info",
  "biz",
  "xyz",
  "me",
  "tv",
  "cc",
  "gg",
  "chat",
  "cloud",
  "site",
  "online",
  "tech",
  "store",
  "link",
]);

// Country codes collide with file extensions (`.pl` Perl, `.pt` PyTorch,
// `.es` ES modules), so they only count as host evidence when the candidate
// lacks a :line suffix — an explicit line reference marks a file and wins.
const COUNTRY_HOSTNAME_TLDS = new Set([
  "uk",
  "de",
  "fr",
  "nl",
  "se",
  "no",
  "fi",
  "dk",
  "pl",
  "ch",
  "at",
  "be",
  "es",
  "it",
  "pt",
  "eu",
  "us",
  "ca",
  "au",
  "nz",
  "jp",
  "kr",
  "cn",
  "br",
  "ru",
  "mx",
  "ie",
  "cz",
  "tr",
  "sg",
  "hk",
]);
