import { expect, test } from "./fixtures";
import { addDefense, openDefense } from "./defense-helpers";
import { openFold, storedPlay } from "./next-inspector";
import {
  expectSheetHeight,
  phoneSheet,
  sheetSettled,
  sheetToPeek,
  sheetToRows,
  tapManOnPhone,
  toastGone,
} from "./next-phone";

test.use({ viewport: { width: 390, height: 844 } });

/**
 * On a phone the defense is adjusted in "All 11", with the field in view over
 * the sheet (ADR 0092), and a man's reads are in his own rows. The sheet at
 * each step is the run's artifact.
 */
test("a phone adjusts the defense under the field, and tips and reads stay reachable", async ({
  page,
}, info) => {
  await page.goto("/");
  await addDefense(page);
  await toastGone(page);
  const sheet = phoneSheet(page);
  await sheet.getByRole("button", { name: /^Show all \d+$/ }).tap();
  await expectSheetHeight(page, "all");
  await sheetSettled(page);
  const row = await openDefense(page);

  // The sheet stays put, so the Coach sees the backers walk up over it.
  await row.getByRole("button", { name: "Show blitz", exact: true }).tap();
  const showing = async () =>
    (await storedPlay(page)).players.filter(
      (man) => man.defensiveTechnique?.showBlitzFromDepth !== undefined,
    );
  await expect.poll(async () => (await showing()).length).toBe(3);
  await expectSheetHeight(page, "all");
  const top = (await sheet.boundingBox())!.y;
  for (const { id } of await showing()) {
    const man = (await page
      .locator(`[data-scene-player="${id}"]`)
      .boundingBox())!;
    expect(man.y + man.height).toBeLessThan(top);
  }
  await page.screenshot({ path: info.outputPath("phone-show-blitz.png") });

  for (const width of [360, 390, 430]) {
    await page.setViewportSize({ width, height: 844 });
    await sheetSettled(page);
    const bounds = await row.evaluate((node) => {
      const right = node.getBoundingClientRect().right;
      return {
        right,
        controls: Math.max(
          ...[...node.querySelectorAll("button, input")].map(
            (control) => control.getBoundingClientRect().right,
          ),
        ),
        clipped: [...node.querySelectorAll(".next-adjust-label")].filter(
          (label) => label.scrollWidth > label.clientWidth,
        ).length,
      };
    });
    expect(bounds.right).toBeLessThanOrEqual(width);
    expect(bounds.controls).toBeLessThanOrEqual(width);
    expect(bounds.clipped).toBe(0);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await row.getByRole("button", { name: "Show blitz", exact: true }).tap();
  await expect.poll(async () => (await showing()).length).toBe(0);

  await row.getByRole("button", { name: "Defensive tips", exact: true }).tap();
  await expect(
    page.getByRole("heading", { name: "Defensive tips", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Reads & scramble", exact: true })
    .tap();
  await expect(page.getByRole("article")).toHaveCount(2);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: info.outputPath("phone-defensive-tips.png") });
  await page.getByRole("button", { name: "Run defense", exact: true }).tap();
  await expect(page.getByRole("article")).toHaveCount(1);
  await page.getByRole("button", { name: "Apply setup", exact: true }).tap();
  await expect.poll(async () => (await showing()).length).toBe(3);

  // One man's reads, in his own rows. The sheet stays for the next one.
  await toastGone(page);
  if ((await sheet.getAttribute("data-height")) !== "peek")
    await sheetToPeek(page);
  const free = (await storedPlay(page)).players.find(
    (man) => man.unit === "defense" && man.label === "F",
  )!;
  await tapManOnPhone(page, free.id);
  await sheetToRows(page);
  await openFold(sheet, "Reads");
  const key = sheet.getByRole("combobox", {
    name: "Offense read key",
    exact: true,
  });
  await key.selectOption("option");
  await expect(key).toHaveValue("option");
  await expectSheetHeight(page, "man");
  await key.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath("phone-reads.png") });
});
