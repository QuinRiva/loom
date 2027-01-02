import { expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { render } from "../../test/render";
import { usePreviewPanelInlineSize } from "../hooks/usePreviewPanelInlineSize";
import { useCarriedPanelWidth } from "./rightPanelWidth";

function Panel({ widthKey }: { widthKey: string }) {
  useCarriedPanelWidth(widthKey);
  return <output>{usePreviewPanelInlineSize({ widthStorageKey: widthKey }).width}</output>;
}

it("keeps each workstream's width, and opens a never-sized one at the last one's", async () => {
  await page.viewport(1400, 900);
  localStorage.clear();
  // What upstream's hook saves for a drag past its soft cap.
  const wide = JSON.stringify({ width: 800, overshoot: 60 });
  localStorage.setItem("wide", wide);
  localStorage.setItem("narrow", "400");
  // Browser storage and React only; no navigation is involved.
  await using screen = await render(<Panel widthKey="narrow" />, { router: false });
  const shown = () => screen.container.textContent;
  expect(shown()).toBe("400");
  await screen.rerender(<Panel widthKey="wide" />);
  expect(shown()).toBe("800");
  expect(localStorage.getItem("wide")).toBe(wide);

  await screen.rerender(<Panel widthKey="fresh" />);
  expect(shown()).toBe("800");
  await screen.rerender(<Panel widthKey="narrow" />);
  await screen.rerender(<Panel widthKey="fresh" />);
  expect(shown()).toBe("800");
});
