import type { FC, ReactNode } from "react";
import type { ZodType } from "zod";

/**
 * Block-registration contract for MDX plan rendering: a read-only subset of
 * BuilderIO's `BlockSpec` (`schema`, `mdx`, `Read`). The `tag` names and their
 * attribute shapes are the stable wire contract: never rename a tag.
 */

/** How a block appears in MDX source. `tag` is the JSX component name (e.g. "DataModel"). */
export interface BlockMdxConfig<TData> {
  /** JSX component name in MDX source. Stable wire contract — never rename. */
  tag: string;
  /** When set, this field is authored as MDX prose *children*, not a prop. */
  childrenField?: keyof TData & string;
  /** Forward already-rendered nested block `children` to `Read` when there is no
   * `childrenField` prose body (structural containers such as `<Columns>`). */
  passChildren?: boolean;
  /** An inline (text) element such as `<Badge>`: written inside a sentence, its
   * children are its label, not nested blocks. Documentation only. */
  inline?: boolean;
}

/** Props passed to a block's read-only renderer. */
export interface PlanBlockReadProps<TData> {
  data: TData;
  /** Stable per-top-level-block id, mirrored to `data-plan-block-id`. `undefined`
   * when the author omitted `id`, so the block emits no attribute and the
   * renderer's `assignBlockIds` fallback can fill a unique `plan-block-N`. */
  blockId: string | undefined;
  /**
   * MDX prose rendered between the block's tags, already resolved to React
   * nodes. Populated for blocks whose `mdx.childrenField` names a prose body
   * (e.g. `<Endpoint>`'s description); `undefined` for self-closing blocks.
   */
  children?: ReactNode;
}

/** One registered plan block: data schema + MDX tag config + read renderer. */
export interface PlanBlock<TData> {
  /** Zod schema validating decoded block `data` before render. */
  schema: ZodType<TData>;
  /** MDX tag config. */
  mdx: BlockMdxConfig<TData>;
  /** Read-only renderer. */
  Read: FC<PlanBlockReadProps<TData>>;
}
