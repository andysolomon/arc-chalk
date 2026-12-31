import { expect, type Locator, type Page } from "@playwright/test";

/** Playback on a desktop's or an iPad's field, open or folded. */
export const playbackBar = (page: Page): Locator =>
  page.getByLabel("Playback controls");

/** The pill the bar opens in, which folds into a round play button. */
export const playbackPill = (page: Page): Locator =>
  page.locator(".timeline-pill");

/** Whether the pill is open, once its transition has landed. */
export async function pillSettled(page: Page, open: boolean): Promise<void> {
  await expect(page.locator(".timeline-dock")).toHaveAttribute(
    "data-open",
    String(open),
  );
  await expect
    .poll(() =>
      playbackPill(page).evaluate(
        (node) => node.getAnimations({ subtree: true }).length,
      ),
    )
    .toBe(0);
}

/** The scrubber. The mouse over the play button opens the pill it is in. */
export async function openScrubber(page: Page): Promise<Locator> {
  const bar = playbackBar(page);
  await bar.getByRole("button", { name: "Play", exact: true }).hover();
  const slider = bar.getByRole("slider", { name: "Scrub the play" });
  await expect(slider).toBeVisible();
  return slider;
}
