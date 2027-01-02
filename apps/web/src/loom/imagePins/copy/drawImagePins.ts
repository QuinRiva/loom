import type { LoomImagePin } from "@t3tools/contracts/composerContext.loom";

import { IMAGE_PIN_COLOR, imagePinHeadDiameter, pinHeadOffset, pinPath } from "../pinGeometry";

export type Surface = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export interface Size {
  readonly width: number;
  readonly height: number;
}

/** The pin's number in white, centred on the surface's origin. */
export function drawPinNumber(surface: Surface, number: number, height: number): void {
  const digits = String(number);
  surface.font = `bold ${height * (digits.length > 1 ? 0.52 : 0.64)}px sans-serif`;
  surface.textAlign = "center";
  surface.textBaseline = "alphabetic";
  surface.fillStyle = "#FFFFFF";
  const { actualBoundingBoxAscent, actualBoundingBoxDescent } = surface.measureText(digits);
  surface.fillText(digits, 0, (actualBoundingBoxAscent - actualBoundingBoxDescent) / 2);
}

/**
 * The picture at the copy's final size with a pin on each spot. Sizes and colours come from a
 * measured trial (plans/image-pin-comments/plan.mdx §3); a change needs measuring again.
 */
export function drawMarkedCopy(
  surface: Surface,
  picture: CanvasImageSource,
  size: Size,
  pins: ReadonlyArray<Pick<LoomImagePin, "number" | "x" | "y">>,
): void {
  // The copy is a JPEG, where a transparent image would turn black.
  surface.fillStyle = "#FFFFFF";
  surface.fillRect(0, 0, size.width, size.height);
  surface.imageSmoothingQuality = "high";
  surface.drawImage(picture, 0, 0, size.width, size.height);
  const diameter = imagePinHeadDiameter(size);
  for (const pin of pins) {
    const spot = { x: pin.x * size.width, y: pin.y * size.height };
    const head = pinHeadOffset(size, spot, diameter);
    const teardrop = (grow: number, colour: string) => {
      surface.fillStyle = colour;
      const path = new Path2D(pinPath({ x: -head.x, y: -head.y }, diameter, grow));
      // oxlint-disable-next-line unicorn/no-array-fill-with-reference-type -- a canvas path, not an array
      surface.fill(path);
    };
    surface.save();
    surface.translate(spot.x + head.x, spot.y + head.y);
    teardrop(Math.max(1, diameter * 0.04), "rgba(0,0,0,0.75)");
    teardrop(0, "#FFFFFF");
    teardrop(-Math.max(1.5, diameter * 0.08), IMAGE_PIN_COLOR);
    drawPinNumber(surface, pin.number, diameter);
    surface.restore();
  }
}
