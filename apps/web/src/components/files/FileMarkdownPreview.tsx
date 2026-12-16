import type { ScopedThreadRef } from "@t3tools/contracts";

import ChatMarkdown from "~/components/ChatMarkdown";
import type { MarkdownExtensions } from "~/markdown/wordsHast";
// loom: one notion of "the directory a document's relative paths resolve against",
// shared with the `.mdx` renderer's `<Image>` block.
import { documentBaseDir } from "./mdx-plan/planDocument";
import { maskMarkdownFrontmatter } from "@t3tools/shared/markdownFrontmatter";

/** The folder a Markdown file's relative links and images resolve from. */
export function fileMarkdownBaseDir(cwd: string, relativePath: string): string {
  return documentBaseDir(relativePath, cwd); // loom: one base-directory rule, shared with the .mdx renderer
}

export function FileMarkdownPreview(props: {
  readonly cwd: string;
  readonly relativePath: string;
  readonly text: string;
  readonly threadRef: ScopedThreadRef;
  readonly workspaceMutationId: string | null;
  readonly className?: string;
  readonly extensions?: MarkdownExtensions | undefined;
  readonly onTaskListChange?:
    | ((input: { readonly markerOffset: number; readonly checked: boolean }) => void)
    | undefined;
}) {
  return (
    <ChatMarkdown
      text={maskMarkdownFrontmatter(props.text)}
      cwd={props.cwd}
      imageBaseDir={documentBaseDir(props.relativePath, props.cwd)}
      threadRef={props.threadRef}
      workspaceMutationId={props.workspaceMutationId}
      className={props.className ?? "mx-auto max-w-4xl px-6 py-5"}
      {...(props.extensions ? { extensions: props.extensions } : {})}
      onTaskListChange={props.onTaskListChange}
    />
  );
}
