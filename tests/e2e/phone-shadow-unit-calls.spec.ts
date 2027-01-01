import { addDefense } from "./defense-helpers";
import { expect, test } from "./fixtures";
import { storedPlay } from "./next-inspector";
import { phoneSheet, sheetSettled, showAll, toastGone } from "./next-phone";

/**
 * A phone gives an offensive Play's shadow defense its unit calls from "All
 * 11" (ADR 0116), in a card of their own under the offense's Line call. The
 * sheet and the field with the calls on are the run's artifacts.
 */
test.use({ viewport: { width: 390, height: 844 } });

test("a phone calls the shadow defense from the sheet", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  await addDefense(page);
  await toastGone(page);
  const sheet = phoneSheet(page);
  const calls = sheet.getByRole("listitem", {
    name: "Shadow defense",
    exact: true,
  });

  for (const [row, title, call] of [
    ["coverage", "Coverages", "Cover 4"],
    ["front", "Front calls", "Pinch"],
    ["linebackers", "Linebacker calls", "Will"],
  ] as const) {
    await showAll(page).tap();
    await sheetSettled(page);
    await calls.locator(`[data-unit-call="${row}"]`).tap();
    const list = page.getByRole("dialog", { name: title });
    await list.getByRole("button", { name: call, exact: true }).tap();
    await expect(list).toBeHidden();
    await expect(sheet).toHaveAttribute("data-height", "closed");
  }
  await expect
    .poll(async () => (await storedPlay(page)).unitCalls)
    .toEqual({ coverage: "cover4", front: "pinch", linebackers: "will" });
  await toastGone(page);
  await page.screenshot({ path: testInfo.outputPath("phone-field.png") });

  await showAll(page).tap();
  await sheetSettled(page);
  await expect(calls).toContainText("Cover 4");
  await expect(calls).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: testInfo.outputPath("phone-sheet.png") });
});
