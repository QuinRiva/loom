import { useGT } from "gt-react";

import { imagePinHeadDiameter, pinHeadOffset } from "./pinGeometry";

/** The pin a sent chip points at, on the marked-up copy that already has the pin drawn on it. */
export interface ImagePinRingSpot {
  readonly number: number;
  readonly x: number;
  readonly y: number;
}

export function ImagePinRing(props: {
  readonly spot: ImagePinRingSpot;
  /** The copy's own size, which its pins were drawn at. */
  readonly natural: { readonly width: number; readonly height: number };
  readonly size: { readonly width: number; readonly height: number };
}) {
  const gt = useGT();
  const { spot, natural, size } = props;
  const diameter = imagePinHeadDiameter(natural);
  const tip = { x: spot.x * natural.width, y: spot.y * natural.height };
  const head = pinHeadOffset(natural, tip, diameter);
  // Around the whole pin, whose tip and far edge are about 1.55 heads apart.
  const circle = {
    cx: tip.x + head.x * 0.74,
    cy: tip.y + head.y * 0.74,
    r: diameter,
    fill: "none",
    vectorEffect: "non-scaling-stroke",
  } as const;
  return (
    <svg
      role="img"
      aria-label={gt`Pin ${{ number: spot.number }}`}
      viewBox={`0 0 ${natural.width} ${natural.height}`}
      className="pointer-events-none absolute start-0 top-0"
      style={size}
    >
      <circle {...circle} strokeWidth={6} className="stroke-black/75" />
      <circle {...circle} strokeWidth={3} className="stroke-white" />
    </svg>
  );
}
