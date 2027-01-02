/**
 * loom: a Markdown file's preview renders trees that `markdownPieces` parsed, which never sees
 * ChatMarkdown's parse flags, so project reference links and bare prose paths are added here.
 */
import { type ReferenceLinker, splitReferenceLinks } from "@t3tools/client-runtime/reference-links";
import type { ElementContent, Root } from "hast";

import { markdownUrlTransform } from "../components/chat/markdownUrlTransform";
import { rehypeChatFilePaths } from "./chatPathScan";

const UNLINKED_TAGS = new Set(["a", "code", "pre", "svg"]);

const linkedTrees = new WeakMap<
  Root,
  { readonly linker: ReferenceLinker | null; readonly tree: Root }
>();

function linkReferences<Node extends ElementContent | Root["children"][number]>(
  children: readonly Node[],
  linker: ReferenceLinker,
): (Node | ElementContent)[] {
  return children.flatMap((child): (Node | ElementContent)[] => {
    if (child.type === "text") {
      return (
        splitReferenceLinks(child.value, linker)?.map(({ text, url }): ElementContent =>
          url === undefined
            ? { type: "text", value: text }
            : {
                type: "element",
                tagName: "a",
                // `markdownPieces` already cleaned the tree's own URLs; these come from a project file.
                properties: { href: markdownUrlTransform(url) },
                children: [{ type: "text", value: text }],
              },
        ) ?? [child]
      );
    }
    if (child.type === "element" && !UNLINKED_TAGS.has(child.tagName)) {
      child.children = linkReferences(child.children, linker);
    }
    return [child];
  });
}

/** One copy per tree and rule set, so a render leaves the piece's DOM, and a selection in it, alone. */
export function linkFileMarkdown(tree: Root, linker: ReferenceLinker | null): Root {
  const known = linkedTrees.get(tree);
  if (known?.linker === linker) return known.tree;
  const copy = structuredClone(tree);
  if (linker) copy.children = linkReferences(copy.children, linker);
  rehypeChatFilePaths()(copy as never);
  linkedTrees.set(tree, { linker, tree: copy });
  return copy;
}
