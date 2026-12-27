/** How long the pop-up waits for a second click, which makes the pin a double-click. */
export const IMAGE_PIN_POPUP_DELAY_MS = 180;
export const IMAGE_PIN_COLOR = "#E11D48";

interface Point {
  readonly x: number;
  readonly y: number;
}

/** A click as fractions of the image's on-screen box, or null when it fell outside it. */
export function imageFraction(
  click: { readonly clientX: number; readonly clientY: number },
  box: Pick<DOMRect, "left" | "top" | "width" | "height">,
): Point | null {
  const x = (click.clientX - box.left) / box.width;
  const y = (click.clientY - box.top) / box.height;
  return x >= 0 && x <= 1 && y >= 0 && y <= 1 ? { x, y } : null;
}

/** A drawn pin's head on a marked-up copy of this size. The ring on a sent pin relies on it too. */
export function imagePinHeadDiameter(copy: { readonly width: number; readonly height: number }) {
  return Math.max(24, 0.04 * Math.min(copy.width, copy.height));
}

const HEAD_DIRECTIONS = [
  [0, -1],
  [0.7, -0.7],
  [-0.7, -0.7],
  [1, 0],
  [-1, 0],
  [0, 1],
  // Only a top corner reaches these.
  [0.7, 0.7],
  [-0.7, 0.7],
] as const;

/** From the tip to the head's centre: the first direction that keeps the head inside the image. */
export function pinHeadOffset(
  image: { readonly width: number; readonly height: number },
  tip: Point,
  diameter: number,
): Point {
  const distance = diameter * 1.05;
  const margin = diameter / 2 + Math.max(1, diameter * 0.04);
  const [x, y] =
    HEAD_DIRECTIONS.find(([dx, dy]) => {
      const centreX = tip.x + dx * distance;
      const centreY = tip.y + dy * distance;
      return (
        centreX >= margin &&
        centreX <= image.width - margin &&
        centreY >= margin &&
        centreY <= image.height - margin
      );
    }) ?? HEAD_DIRECTIONS[0];
  return { x: x * distance, y: y * distance };
}

/** The teardrop as an SVG path with its head centred on the origin, grown or shrunk by `grow`. */
export function pinPath(tip: Point, diameter: number, grow: number): string {
  const radius = diameter / 2 + grow;
  const distance = Math.hypot(tip.x, tip.y);
  const spread = Math.acos(Math.min(1, diameter / 2 / distance));
  const angle = Math.atan2(tip.y, tip.x);
  const reach = 1 + Math.max(0, grow) / distance;
  const on = (at: number) => `${radius * Math.cos(at)} ${radius * Math.sin(at)}`;
  return `M${on(angle + spread)}A${radius} ${radius} 0 1 1 ${on(angle - spread)}L${tip.x * reach} ${tip.y * reach}Z`;
}
