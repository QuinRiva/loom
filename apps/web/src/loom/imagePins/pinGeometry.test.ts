import { describe, expect, it } from "vite-plus/test";

import { imageFraction, pinHeadOffset } from "./pinGeometry";

describe("imageFraction", () => {
  // A 400 by 200 image in a viewport at (50, 30).
  it.each([
    { zoom: 1, scrollLeft: 0, scrollTop: 0 },
    { zoom: 2, scrollLeft: 120, scrollTop: 60 },
    { zoom: 7.5, scrollLeft: 1_111, scrollTop: 640 },
  ])("names the same spot at zoom $zoom", ({ zoom, scrollLeft, scrollTop }) => {
    const box = {
      left: 50 - scrollLeft,
      top: 30 - scrollTop,
      width: 400 * zoom,
      height: 200 * zoom,
    };
    const click = { clientX: box.left + 100 * zoom, clientY: box.top + 150 * zoom };
    const spot = imageFraction(click, box)!;
    expect(spot.x).toBeCloseTo(0.25);
    expect(spot.y).toBeCloseTo(0.75);
  });

  it("ignores a click off the image", () => {
    const box = { left: 50, top: 30, width: 400, height: 200 };
    expect(imageFraction({ clientX: 49, clientY: 60 }, box)).toBeNull();
    expect(imageFraction({ clientX: 60, clientY: 231 }, box)).toBeNull();
  });
});

it("swings the head to stay inside the image at an edge", () => {
  const image = { width: 400, height: 200 };
  const side = (x: number, y: number) => {
    const offset = pinHeadOffset(image, { x, y }, 20);
    return [Math.sign(offset.x), Math.sign(offset.y)];
  };
  expect(side(200, 100)).toEqual([0, -1]);
  expect(side(0, 100)).toEqual([1, -1]);
  expect(side(400, 100)).toEqual([-1, -1]);
  expect(side(200, 0)).toEqual([0, 1]);
  expect(side(0, 0)).toEqual([1, 1]);
  expect(side(400, 0)).toEqual([-1, 1]);
});
