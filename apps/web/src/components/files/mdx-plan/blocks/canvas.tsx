import {
  createContext,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { z } from "zod";

import { observeResize } from "~/lib/observeResize";
import { cn } from "~/lib/utils";

import type { CanvasTransform } from "../annotation/anchoring";
import type { PlanBlock, PlanBlockReadProps } from "../blockTypes";
import { ScreenRead, type ScreenData, type ScreenFidelity, type WireframeSurface } from "./screen";

/**
 * The spatial canvas: `<DesignBoard>` sets a board-unit space at {@link CANVAS_BOARD_SCALE},
 * provided as context. Artboards render in the live DOM; node-pinned notes resolve via the
 * `wireframe` anchor branch.
 */

/** ~2 board-units per pixel (BuilderIO's canvas scale). */
const CANVAS_BOARD_SCALE = 0.5;

/** Pixels are relative to the board surface's top-left (the same space the authored
 * overlays live in), so no page offset is needed. */
const CANVAS_TRANSFORM: CanvasTransform = {
  boardScale: CANVAS_BOARD_SCALE,
  boardToPixel: ({ x, y }) => ({ x: x * CANVAS_BOARD_SCALE, y: y * CANVAS_BOARD_SCALE }),
};

const CanvasTransformContext = createContext<CanvasTransform>(CANVAS_TRANSFORM);
const SURFACE_CLASS = "plan-canvas-surface";

/** Escape an id for a quoted attribute selector (connector/annotation targets). */
const escapeId = (id: string): string =>
  typeof CSS !== "undefined" && CSS.escape ? CSS.escape(id) : id.replace(/["\\]/g, "\\$&");

/** Rect of `[data-plan-block-id=id]` relative to the board surface, or null. */
function rectWithinSurface(
  surface: HTMLElement,
  id: string,
): { left: number; top: number; width: number; height: number } | null {
  let target: Element | null;
  try {
    target = surface.querySelector(`[data-plan-block-id="${escapeId(id)}"]`);
  } catch {
    return null;
  }
  if (!target) return null;
  const s = surface.getBoundingClientRect();
  const r = target.getBoundingClientRect();
  return { left: r.left - s.left, top: r.top - s.top, width: r.width, height: r.height };
}

/* DesignBoard \u2014 coordinate space + transform provider                        */

export interface DesignBoardData {
  title?: string;
  /** Board extent (units) used as a *minimum* footprint; the board auto-grows to
   * contain its positioned children. */
  width?: number;
  height?: number;
}

const designBoardSchema = z.object({
  title: z.string().max(300).optional(),
  width: z.number().min(0).max(20_000).optional(),
  height: z.number().min(0).max(20_000).optional(),
}) as unknown as z.ZodType<DesignBoardData>;

function DesignBoardRead({ data, blockId, children }: PlanBlockReadProps<DesignBoardData>) {
  const transform = CANVAS_TRANSFORM;
  const surfaceRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ width: number; height: number }>({
    width: (data.width ?? 0) * transform.boardScale,
    height: (data.height ?? 0) * transform.boardScale,
  });

  // Absolutely-positioned children don't contribute to the surface's scroll size,
  // so measure them and grow the surface to contain every artboard/frame/note.
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- measures the absolutely positioned artboards in the DOM to size the scroll surface
  useLayoutEffect(() => {
    const surface = surfaceRef.current;
    if (!surface) return;
    const fit = () => {
      const base = surface.getBoundingClientRect();
      let maxRight = (data.width ?? 0) * transform.boardScale;
      let maxBottom = (data.height ?? 0) * transform.boardScale;
      for (const child of surface.querySelectorAll<HTMLElement>("[data-canvas-item]")) {
        const r = child.getBoundingClientRect();
        maxRight = Math.max(maxRight, r.right - base.left);
        maxBottom = Math.max(maxBottom, r.bottom - base.top);
      }
      setSize({ width: Math.ceil(maxRight) + 24, height: Math.ceil(maxBottom) + 24 });
    };
    fit();
    return observeResize(surface, fit);
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- New children are new items to fit the board around.
  }, [children, data.width, data.height, transform.boardScale]);

  return (
    <CanvasTransformContext.Provider value={transform}>
      <figure
        data-plan-block-id={blockId}
        data-plan-block-type="canvas"
        className="plan-canvas my-6"
      >
        {data.title ? <figcaption className="plan-canvas-title">{data.title}</figcaption> : null}
        <div className="plan-canvas-scroll">
          <div
            ref={surfaceRef}
            className={SURFACE_CLASS}
            style={{ width: size.width || undefined, height: size.height || undefined }}
          >
            {children}
          </div>
        </div>
      </figure>
    </CanvasTransformContext.Provider>
  );
}

export const designBoardBlock: PlanBlock<DesignBoardData> = {
  schema: designBoardSchema,
  Read: DesignBoardRead,
  mdx: {
    tag: "DesignBoard",
    passChildren: true,
  },
};

/* Section \u2014 a labelled frame grouping artboards (visual only)                */

export interface SectionData {
  title?: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

const sectionSchema = z.object({
  title: z.string().max(300).optional(),
  x: z.number(),
  y: z.number(),
  width: z.number().min(0).max(20_000),
  height: z.number().min(0).max(20_000),
}) as unknown as z.ZodType<SectionData>;

function SectionRead({ data, children }: PlanBlockReadProps<SectionData>) {
  const { boardToPixel, boardScale } = useContext(CanvasTransformContext);
  const origin = boardToPixel({ x: data.x, y: data.y });
  // `display:contents` keeps this element out of layout so the frame box AND the
  // nested artboards all position against the DesignBoard surface (global board
  // coordinates), rather than nesting a second positioning context.
  return (
    <div className="contents">
      <div
        data-canvas-item
        className="plan-canvas-section-frame"
        style={{
          position: "absolute",
          left: origin.x,
          top: origin.y,
          width: data.width * boardScale,
          height: data.height * boardScale,
        }}
      >
        {data.title ? <span className="plan-canvas-section-label">{data.title}</span> : null}
      </div>
      {children}
    </div>
  );
}

export const sectionBlock: PlanBlock<SectionData> = {
  schema: sectionSchema,
  Read: SectionRead,
  mdx: {
    tag: "Section",
    passChildren: true,
  },
};

/* Artboard \u2014 a positioned wireframe/design screen                            */

export interface ArtboardData {
  x: number;
  y: number;
  surface: WireframeSurface;
  html: string;
  caption?: string;
  fidelity?: ScreenFidelity;
}

const artboardSchema = z.object({
  x: z.number(),
  y: z.number(),
  surface: z.enum(["browser", "desktop", "mobile", "popover", "panel"]).default("browser"),
  html: z.string().max(200_000),
  caption: z.string().max(500).optional(),
  fidelity: z.enum(["wireframe", "design"]).optional(),
}) as unknown as z.ZodType<ArtboardData>;

function ArtboardRead({ data, blockId }: PlanBlockReadProps<ArtboardData>) {
  const { boardToPixel } = useContext(CanvasTransformContext);
  const origin = boardToPixel({ x: data.x, y: data.y });
  const screen: ScreenData = {
    surface: data.surface,
    html: data.html,
    ...(data.caption !== undefined ? { caption: data.caption } : {}),
    ...(data.fidelity !== undefined ? { fidelity: data.fidelity } : {}),
  };
  // The positioned wrapper carries no annotation attributes; the inner ScreenRead
  // figure carries data-plan-block-type + data-plan-block-id + data-wf-node, so
  // node-pin anchoring resolves exactly as for a standalone <Screen>.
  return (
    <div
      data-canvas-item
      className="plan-canvas-artboard"
      style={{ position: "absolute", left: origin.x, top: origin.y }}
    >
      <ScreenRead data={screen} blockId={blockId} flow={false} />
    </div>
  );
}

export const artboardBlock: PlanBlock<ArtboardData> = {
  schema: artboardSchema,
  Read: ArtboardRead,
  mdx: {
    tag: "Artboard",
  },
};

/* Annotation \u2014 an authored gutter note parked beside a target artboard       */

export type AnnotationPlacement = "left" | "right" | "top" | "bottom";

export interface AnnotationData {
  /** Artboard id to park beside (its `data-plan-block-id`). */
  targetId?: string;
  placement?: AnnotationPlacement;
  /** Free-floating board coordinates when there is no target. */
  x?: number;
  y?: number;
  /** Note body (MDX prose children). */
  text?: string;
}

const annotationSchema = z.object({
  targetId: z.string().max(200).optional(),
  placement: z.enum(["left", "right", "top", "bottom"]).optional(),
  x: z.number().optional(),
  y: z.number().optional(),
  text: z.string().max(4000).optional(),
}) as unknown as z.ZodType<AnnotationData>;

const ANNOTATION_GAP = 12;

function AnnotationRead({ data, blockId, children }: PlanBlockReadProps<AnnotationData>) {
  const { boardToPixel } = useContext(CanvasTransformContext);
  const selfRef = useRef<HTMLDivElement>(null);
  const freePt =
    data.x !== undefined && data.y !== undefined ? boardToPixel({ x: data.x, y: data.y }) : null;
  const free = freePt ? { left: freePt.x, top: freePt.y } : null;
  const [pos, setPos] = useState<{ left: number; top: number } | null>(free);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- places a note against its target's measured DOM rect, re-placing on resize
  useLayoutEffect(() => {
    const self = selfRef.current;
    const surface = self?.closest<HTMLElement>(`.${SURFACE_CLASS}`);
    if (!self || !surface) return;
    const place = () => {
      const target = data.targetId ? rectWithinSurface(surface, data.targetId) : null;
      if (!target) {
        // oxlint-disable-next-line react/exhaustive-effect-dependencies -- A free note re-places when its coordinates change, not when its object is rebuilt.
        if (free) setPos(free);
        return;
      }
      const w = self.offsetWidth;
      const h = self.offsetHeight;
      const placement = data.placement ?? "right";
      const spots: Record<AnnotationPlacement, { left: number; top: number }> = {
        right: { left: target.left + target.width + ANNOTATION_GAP, top: target.top },
        left: { left: target.left - w - ANNOTATION_GAP, top: target.top },
        top: { left: target.left, top: target.top - h - ANNOTATION_GAP },
        bottom: { left: target.left, top: target.top + target.height + ANNOTATION_GAP },
      };
      setPos(spots[placement]);
    };
    place();
    return observeResize(surface, place);
  }, [data.targetId, data.placement, free?.left, free?.top]);

  return (
    <div
      ref={selfRef}
      data-canvas-item
      data-plan-block-id={blockId}
      data-plan-block-type="annotation"
      className="plan-canvas-annotation"
      style={{
        position: "absolute",
        left: pos?.left ?? 0,
        top: pos?.top ?? 0,
        visibility: pos ? "visible" : "hidden",
      }}
    >
      {(children as ReactNode) ?? data.text}
    </div>
  );
}

export const annotationBlock: PlanBlock<AnnotationData> = {
  schema: annotationSchema,
  Read: AnnotationRead,
  mdx: {
    tag: "Annotation",
    childrenField: "text",
  },
};

/* Connector \u2014 a flow line between two artboards                              */

export interface ConnectorData {
  from: string;
  to: string;
  label?: string;
}

const connectorSchema = z.object({
  from: z.string().min(1).max(200),
  to: z.string().min(1).max(200),
  label: z.string().max(200).optional(),
}) as unknown as z.ZodType<ConnectorData>;

interface ConnectorLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

function ConnectorRead({ data }: PlanBlockReadProps<ConnectorData>) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [line, setLine] = useState<ConnectorLine | null>(null);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- draws a connector between two items' measured DOM rects, redrawn on resize
  useEffect(() => {
    const surface = rootRef.current?.closest<HTMLElement>(`.${SURFACE_CLASS}`);
    if (!surface) return;
    const draw = () => {
      const from = rectWithinSurface(surface, data.from);
      const to = rectWithinSurface(surface, data.to);
      if (!from || !to) {
        setLine(null);
        return;
      }
      // Connect nearest horizontal edges (from-right \u2192 to-left, or reversed).
      const fromRightOfTo = from.left > to.left;
      const start = {
        x: fromRightOfTo ? from.left : from.left + from.width,
        y: from.top + from.height / 2,
      };
      const end = {
        x: fromRightOfTo ? to.left + to.width : to.left,
        y: to.top + to.height / 2,
      };
      setLine({ x1: start.x, y1: start.y, x2: end.x, y2: end.y });
    };
    draw();
    return observeResize(surface, draw);
  }, [data.from, data.to]);

  // Derive the arrowhead marker id from React's per-instance useId (DOM-safe,
  // collision-free) rather than embedding raw author ids — author ids may carry
  // whitespace/special chars that break the `url(#…)` ref, and duplicate
  // from/to pairs would otherwise mint duplicate DOM ids (NH5).
  const markerId = `plan-connector-arrow-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <div ref={rootRef} className="plan-canvas-connector" style={{ position: "absolute", inset: 0 }}>
      {line ? (
        <svg className="plan-canvas-connector-svg" width="100%" height="100%" aria-hidden>
          <defs>
            <marker
              id={markerId}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" className="fill-muted-foreground" />
            </marker>
          </defs>
          <line
            x1={line.x1}
            y1={line.y1}
            x2={line.x2}
            y2={line.y2}
            className="stroke-muted-foreground/70"
            strokeWidth={1.5}
            strokeDasharray="5 4"
            markerEnd={`url(#${markerId})`}
          />
          {data.label ? (
            <text
              x={(line.x1 + line.x2) / 2}
              y={(line.y1 + line.y2) / 2 - 6}
              textAnchor="middle"
              className={cn("plan-canvas-connector-label", "fill-muted-foreground")}
            >
              {data.label}
            </text>
          ) : null}
        </svg>
      ) : null}
    </div>
  );
}

export const connectorBlock: PlanBlock<ConnectorData> = {
  schema: connectorSchema,
  Read: ConnectorRead,
  mdx: {
    tag: "Connector",
  },
};
