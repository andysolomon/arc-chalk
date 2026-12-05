import { type Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { addDefense } from "./defense-helpers";
import { storedPlay } from "./next-inspector";
import {
  phoneSheet,
  sheetToRows,
  tapManOnPhone,
  toastGone,
} from "./next-phone";

/**
 * The selection's bar over the field is for a group (ADR 0052): two men or
 * more. One man picked, offense or defense, has his own sheet, and that is
 * where a lone defender's adjustments open — on him, with the rest of the
 * defense a choice away in the dialog. His sheet is his rows, which the
 * sheet raises to, and Defensive adjustments is in them. The sheet with his
 * adjustments open over it is the run's artifact.
 */
test.use({ viewport: { width: 390, height: 844 } });

const bar = (page: Page) =>
  page.getByRole("toolbar", { name: "Selected player actions" });

test("one defender picked has no bar over the field, and his sheet adjusts him", async ({
  page,
}, info) => {
  await page.goto("/");
  await addDefense(page);
  const play = await storedPlay(page);
  const free = play.players.find(
    (man) => man.unit === "defense" && man.label === "F",
  )!;
  expect(free).toBeDefined();

  await toastGone(page);
  await tapManOnPhone(page, free.id);
  await expect(bar(page)).toHaveCount(0);
  await tapManOnPhone(page, "q");
  await expect(bar(page)).toHaveCount(0);
  await tapManOnPhone(page, free.id);
  await sheetToRows(page);
  await phoneSheet(page)
    .getByRole("button", { name: "Defensive adjustments", exact: true })
    .tap();
  const dialog = page.getByRole("dialog", {
    name: "Defensive adjustments",
    exact: true,
  });
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole("combobox", { name: "Adjustment scope", exact: true }),
  ).toHaveValue("selection");
  await page.screenshot({
    path: info.outputPath("phone-lone-defender-adjustments.png"),
  });

  // The rest of the defense is one choice away.
  await dialog
    .getByRole("combobox", { name: "Adjustment scope", exact: true })
    .selectOption("all");
  await expect(
    dialog.getByRole("combobox", { name: "Adjustment scope", exact: true }),
  ).toHaveValue("all");
});
