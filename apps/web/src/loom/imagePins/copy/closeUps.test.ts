import { expect, it } from "vite-plus/test";

import { closeUpSheet, pinsNeedingCloseUp } from "./closeUps";

it("picks pins dropped while zoomed in and pins within a head of another", () => {
  // A head is 40 px on this copy.
  const copy = { width: 1_000, height: 1_000 };
  const pins = [
    { number: 1, x: 0.1, y: 0.1 },
    { number: 2, x: 0.13, y: 0.12 },
    { number: 3, x: 0.5, y: 0.5 },
    { number: 4, x: 0.541, y: 0.5 },
    { number: 5, x: 0.9, y: 0.9, closeUp: true as const },
  ];
  expect(pinsNeedingCloseUp(pins, copy).map((pin) => pin.number)).toEqual([1, 2, 5]);
});

it("keeps the sheet inside what the model takes whole, however many tiles it has", () => {
  for (const count of [1, 5, 60]) {
    const { size } = closeUpSheet({ width: 7_680, height: 4_320 }, count);
    expect(Math.max(size.width, size.height)).toBeLessThanOrEqual(2_000);
  }
  // A small original is enlarged, so a tile is never a thumbnail.
  expect(closeUpSheet({ width: 800, height: 600 }, 1)).toMatchObject({ cut: 90, tile: 256 });
});
