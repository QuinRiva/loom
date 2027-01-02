import { ThreadId } from "@t3tools/contracts/baseSchemas"; // loom: the Clear all case
import { describe, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import "~/index.css"; // loom: the Clear all case needs the real layout
import { render } from "../../../test/render";
import { AnchoredToastProvider, ToastProvider, toastManager } from "./toast";

describe("toastManager", () => {
  it("shows a toast added before any provider mounted", async () => {
    toastManager.add({ type: "info", title: "Raised before the first render" });

    await using _screen = await render(<ToastProvider>{null}</ToastProvider>);

    await expect.element(page.getByText("Raised before the first render")).toBeVisible();
  });

  it("clamps a long error description unless the toast asks for all of it", async () => {
    const clamped = "Clamped: the peer said no. ".repeat(8);
    const whole = "Whole: the peer said no. ".repeat(8);
    toastManager.add({ type: "error", title: "Clamped error", description: clamped });
    toastManager.add({
      type: "error",
      title: "Whole error",
      description: whole,
      data: { fullDescription: true },
    });

    await using _screen = await render(<ToastProvider>{null}</ToastProvider>);

    await expect.element(page.getByText(clamped.trim())).toHaveClass("line-clamp-4");
    await expect.element(page.getByText(whole.trim())).not.toHaveClass("line-clamp-4");
  });

  // loom: Base UI limits toasts over every thread, so here the lower two count as past its limit.
  it("keeps Clear all below the toasts while another thread has some too", async () => {
    toastManager.close();
    await using _screen = await render(<ToastProvider>{null}</ToastProvider>);
    for (const title of ["Lowest", "Middle", "Top"]) toastManager.add({ type: "info", title });
    for (const title of ["Elsewhere one", "Elsewhere two"]) {
      toastManager.add({ type: "info", title, data: { threadId: ThreadId.make("elsewhere") } });
    }
    // The pointer on the top one opens the stack; it reaches the lowest once that is in place.
    await page.getByText("Top").hover();
    await page.getByText("Lowest").hover();

    // A toast over the button would take this click.
    await userEvent.click(page.getByRole("button", { name: "Dismiss all 5 notifications" }));
    await expect.element(page.getByText("Lowest")).not.toBeInTheDocument();
  });

  it("keeps the empty anchored toast viewport out of the accessibility tree", async () => {
    await using _screen = await render(<AnchoredToastProvider>{null}</AnchoredToastProvider>);

    const anchoredViewport = document.querySelector("[data-slot=toast-viewport-anchored]");
    expect(anchoredViewport).toHaveAttribute("aria-live", "polite");
    expect(anchoredViewport).not.toHaveAttribute("tabindex");
    expect(anchoredViewport).toHaveProperty("onclick", null);
    expect(document.querySelector("[data-slot=toast-portal-anchored]")).toHaveAttribute(
      "role",
      "none",
    );
  });
});
