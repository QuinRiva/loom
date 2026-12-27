import { useGT } from "gt-react";

import type { ImagePinReviewCommentContext } from "../../reviewCommentContext";
import { IMAGE_PIN_COLOR, pinHeadOffset, pinPath } from "./pinGeometry";

const HEAD_DIAMETER = 28;

function ImagePinMarker(props: {
  readonly pin: ImagePinReviewCommentContext;
  readonly size: { readonly width: number; readonly height: number };
  readonly open: boolean;
  readonly onOpen: () => void;
  readonly attach: ((marker: HTMLElement | null) => void) | undefined;
}) {
  const gt = useGT();
  const { pin, size, open, attach } = props;
  const spot = { x: pin.x * size.width, y: pin.y * size.height };
  const head = pinHeadOffset(size, spot, HEAD_DIAMETER);
  const tip = { x: -head.x, y: -head.y };
  const digits = String(pin.number);
  return (
    <button
      ref={attach}
      type="button"
      data-image-pin={pin.number}
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-label={
        pin.text
          ? gt`Pin ${{ number: pin.number }}: ${{ comment: pin.text }}`
          : gt`Pin ${{ number: pin.number }}`
      }
      className="pointer-events-auto absolute cursor-pointer rounded-full outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-expanded:z-10"
      style={{
        left: spot.x + head.x - HEAD_DIAMETER / 2,
        top: spot.y + head.y - HEAD_DIAMETER / 2,
        width: HEAD_DIAMETER,
        height: HEAD_DIAMETER,
      }}
      // The image under the marker must not pan, drop a pin or zoom.
      onPointerDown={(event) => event.stopPropagation()}
      onMouseDown={(event) => {
        // Keep focus in this pin's own pop-up, which would otherwise close.
        if (open) event.preventDefault();
      }}
      onClick={(event) => {
        event.stopPropagation();
        props.onOpen();
      }}
      onDoubleClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") event.stopPropagation();
      }}
    >
      <svg
        aria-hidden="true"
        viewBox={`${-HEAD_DIAMETER / 2} ${-HEAD_DIAMETER / 2} ${HEAD_DIAMETER} ${HEAD_DIAMETER}`}
        className="pointer-events-none block size-full overflow-visible"
      >
        <path d={pinPath(tip, HEAD_DIAMETER, 1)} className="fill-black/75" />
        <path d={pinPath(tip, HEAD_DIAMETER, 0)} className="fill-white" />
        <path d={pinPath(tip, HEAD_DIAMETER, -HEAD_DIAMETER * 0.08)} fill={IMAGE_PIN_COLOR} />
        <text
          textAnchor="middle"
          dominantBaseline="central"
          className="fill-white font-bold"
          fontSize={HEAD_DIAMETER * (digits.length > 1 ? 0.52 : 0.64)}
        >
          {digits}
        </text>
      </svg>
    </button>
  );
}

/** The markers over the image, inside its scrolling viewport so they move with it. */
export function ImagePinLayer(props: {
  readonly pins: ReadonlyArray<ImagePinReviewCommentContext>;
  readonly size: { readonly width: number; readonly height: number };
  readonly openPinId: string | null;
  readonly onOpenMarker: (marker: HTMLElement | null) => void;
  readonly onOpen: (pin: ImagePinReviewCommentContext) => void;
}) {
  if (props.pins.length === 0) return null;
  return (
    <div className="pointer-events-none absolute start-0 top-0 overflow-clip" style={props.size}>
      {props.pins.map((pin) => (
        <ImagePinMarker
          key={pin.id}
          pin={pin}
          size={props.size}
          open={pin.id === props.openPinId}
          onOpen={() => props.onOpen(pin)}
          attach={pin.id === props.openPinId ? props.onOpenMarker : undefined}
        />
      ))}
    </div>
  );
}
