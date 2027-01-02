import type { LoomImagePin } from "@t3tools/contracts/composerContext.loom";
import { IMAGE_ATTACHMENT_MAX_EDGE } from "@t3tools/client-runtime/image-attachment-size";

import { IMAGE_PIN_COLOR, imagePinHeadDiameter } from "../pinGeometry";
import { drawPinNumber, type Size, type Surface } from "./drawImagePins";

const MIN_TILE = 256;
const GAP = 16;

/** Pins the copy alone leaves unclear: dropped while zoomed in, or within a head of another. */
export function pinsNeedingCloseUp<Pin extends Pick<LoomImagePin, "x" | "y" | "closeUp">>(
  pins: ReadonlyArray<Pin>,
  copy: Size,
): Pin[] {
  const near = imagePinHeadDiameter(copy);
  return pins.filter(
    (pin) =>
      pin.closeUp ||
      pins.some(
        (other) =>
          other !== pin &&
          Math.hypot((other.x - pin.x) * copy.width, (other.y - pin.y) * copy.height) < near,
      ),
  );
}

/** One sheet of square tiles, each cut from the original at its own resolution, under its number. */
export function closeUpSheet(picture: Size, count: number) {
  const cut = Math.max(1, Math.round(0.15 * Math.min(picture.width, picture.height)));
  const tile = Math.max(MIN_TILE, cut);
  const label = Math.round(tile * 0.16);
  const columns = Math.ceil(Math.sqrt(count));
  const width = GAP + columns * (tile + GAP);
  const height = GAP + Math.ceil(count / columns) * (label + tile + GAP);
  const scale = Math.min(1, IMAGE_ATTACHMENT_MAX_EDGE / Math.max(width, height));
  return {
    size: { width: Math.round(width * scale), height: Math.round(height * scale) },
    cut,
    tile,
    label,
    columns,
    scale,
  };
}

export function drawCloseUps(
  surface: Surface,
  picture: CanvasImageSource & Size,
  sheet: ReturnType<typeof closeUpSheet>,
  pins: ReadonlyArray<Pick<LoomImagePin, "number" | "x" | "y">>,
): void {
  const { cut, tile, label, columns, scale, size } = sheet;
  surface.fillStyle = "#FFFFFF";
  surface.fillRect(0, 0, size.width, size.height);
  surface.imageSmoothingQuality = "high";
  surface.scale(scale, scale);
  for (const [index, pin] of pins.entries()) {
    const left = GAP + (index % columns) * (tile + GAP);
    const top = GAP + Math.floor(index / columns) * (label + tile + GAP);
    surface.fillStyle = IMAGE_PIN_COLOR;
    surface.fillRect(left, top, tile, label);
    surface.save();
    surface.translate(left + tile / 2, top + label / 2);
    drawPinNumber(surface, pin.number, label * 1.25);
    surface.restore();
    // Past an edge the tile stays white, so the spot is always at its centre.
    surface.drawImage(
      picture,
      pin.x * picture.width - cut / 2,
      pin.y * picture.height - cut / 2,
      cut,
      cut,
      left,
      top + label,
      tile,
      tile,
    );
  }
}
