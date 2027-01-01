import type { Page } from "@playwright/test";

import { expect, pinClock, test } from "./fixtures";
import { backToPlays, phoneBar, phonePlays } from "./next-phone";

/**
 * Play groups on a phone's list of Plays (ADR 0098). A row's "⋯" is always
 * there under a finger. It starts a group, the heading folds it, and a tap
 * on a Play under the heading opens it as any row does.
 *
 * Ends on phone-play-groups.png, a group of two Plays at 390×844, and on
 * phone-add-to-group.png, the dialog that puts a Play in a group. Every run
 * starts from the Stick starter Playbook with the clock pinned.
 */
test.use({ viewport: { width: 390, height: 844 }, phoneStartsInPlay: false });

const rows = (page: Page) => phonePlays(page).locator("[data-play]");
const row = (page: Page, name: string) =>
  phonePlays(page).locator(`[data-play][title="${name}"]`);
const heading = (page: Page) => phonePlays(page).locator(".next-group-head");

async function more(page: Page, name: string) {
  await phonePlays(page)
    .getByRole("button", { name: `More for ${name}`, exact: true })
    .tap();
  return page.getByRole("menu", { name: `More for ${name}`, exact: true });
}

test("groups two Plays on a phone, folds the group, and opens a Play from it", async ({
  page,
}, testInfo) => {
  await pinClock(page);
  await page.goto("/?seed=starter");
  await expect(rows(page)).toHaveCount(8, { timeout: 30_000 });

  await (
    await more(page, "Four Verticals")
  )
    .getByRole("menuitem", { name: "Add to group…" })
    .tap();
  // With no group to pick, the field has the caret and the keyboard is up.
  const dialog = page.getByRole("dialog", { name: "Add to group" });
  const name = dialog.getByRole("textbox", { name: "Group name" });
  await expect(name).toBeFocused();
  await name.fill("Red zone");
  await dialog.getByRole("button", { name: "Create group" }).tap();
  await expect(heading(page)).toHaveAccessibleName("Red zone, group of 1 play");

  await (
    await more(page, "Outside Zone — Pull")
  )
    .getByRole("menuitem", { name: "Add to group…" })
    .tap();
  // With a group to pick, the keyboard stays down and off the list.
  const pick = dialog.getByRole("button", { name: "Red zone", exact: true });
  await expect(pick).toBeVisible();
  await expect(name).not.toBeFocused();
  expect((await pick.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await page.screenshot({
    path: testInfo.outputPath("phone-add-to-group.png"),
  });
  await pick.tap();
  await expect(heading(page)).toHaveAccessibleName(
    "Red zone, group of 2 plays",
  );

  // The group stays at the top, and Plays inside it keep their two-line
  // layout with badge and unit indicators. A finger has 44 px on the heading
  // and on each "⋯".
  const top = await phonePlays(page)
    .locator("[data-play], .next-group-head")
    .evaluateAll((all) =>
      all
        .map((node) => ({
          top: node.getBoundingClientRect().top,
          name: node.matches(".next-group-head")
            ? `# ${node.querySelector(".next-group-title")?.textContent ?? ""}`
            : (node.getAttribute("title") ?? ""),
        }))
        .sort((left, right) => left.top - right.top)
        .map(({ name }) => name),
    );
  expect(top.slice(0, 3)).toEqual([
    "# Red zone",
    "Four Verticals",
    "Outside Zone — Pull",
  ]);
  expect((await heading(page).boundingBox())?.height).toBe(42);
  const member = row(page, "Four Verticals");
  expect((await member.boundingBox())?.height).toBe(54);
  await expect(member.locator(".next-badge")).toBeVisible();
  await expect(member.locator(".unit-letter")).toBeVisible();
  await expect(member.locator(".next-play-about")).toContainText("Pass");
  const dots = await phonePlays(page)
    .getByRole("button", { name: "More for Four Verticals", exact: true })
    .boundingBox();
  expect(dots?.width).toBe(44);
  await page.screenshot({ path: testInfo.outputPath("phone-play-groups.png") });

  await heading(page).tap();
  await expect(rows(page)).toHaveCount(6);
  await heading(page).tap();
  await expect(rows(page)).toHaveCount(8);

  await row(page, "Four Verticals").tap();
  await expect(
    phoneBar(page).getByRole("heading", { name: "Four Verticals" }),
  ).toBeVisible();
  await backToPlays(page);
  await expect(row(page, "Four Verticals")).toHaveAttribute(
    "data-member",
    "true",
  );
});
