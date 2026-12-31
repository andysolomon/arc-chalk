import type { Page } from "@playwright/test";

import { expect, openSeededEditor, test } from "./fixtures";
import {
  linePanel,
  manPanel,
  openPanelMore,
  storedPlay,
} from "./next-inspector";
import {
  expectSheetHeight,
  phoneSheet,
  sheetSettled,
  closeSheet,
  sheetToRows,
  tapManOnPhone,
} from "./next-phone";

/**
 * The sidebar's panels in a phone's sheet (ADR 0106, ADR 0108): the three dots
 * stand beside "Done" in the sheet's head, a man on offense starts with his
 * tag, a route shows its three common endings, and no call's name is cut off.
 * The desktop's panels are sidebar-controls.spec, and the pictures themselves
 * are phone-chalkboard.spec. Each test ends on pictures of the sheet, from the
 * Stick starter Playbook.
 */

const shot = async (page: Page, path: string) => {
  await sheetSettled(page);
  await page.screenshot({ animations: "disabled", path });
};

test("keeps a man's looks behind three dots in the sheet's head", async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);
  const y = async () =>
    (await storedPlay(page)).players.find(({ id }) => id === "y")!;
  await tapManOnPhone(page, "y");
  const sheet = await sheetToRows(page);
  await expect(
    manPanel(page, "Y").getByRole("textbox").first(),
  ).toHaveAccessibleName("Tag under");
  await shot(page, testInfo.outputPath("phone-man.png"));

  // The dots share a line with Done, and both are a finger's size.
  const trigger = sheet.getByRole("button", { name: "More for Y" });
  const done = sheet.getByRole("button", { name: "Done", exact: true });
  const dotsBox = (await trigger.boundingBox())!;
  const doneBox = (await done.boundingBox())!;
  expect(dotsBox.width).toBeGreaterThanOrEqual(44);
  expect(dotsBox.height).toBeGreaterThanOrEqual(44);
  expect(dotsBox.x + dotsBox.width).toBeLessThanOrEqual(doneBox.x);
  expect(
    Math.abs(dotsBox.y + dotsBox.height / 2 - (doneBox.y + doneBox.height / 2)),
  ).toBeLessThanOrEqual(2);

  // They open a sheet of their own. A tap over it puts it away, keeps the
  // letter typed there, and leaves his rows up.
  const dots = await openPanelMore(page);
  await shot(page, testInfo.outputPath("phone-three-dots.png"));
  const letter = dots.getByRole("textbox", { name: "Letter" });
  await letter.fill("H");
  const open = (await dots.boundingBox())!;
  await page.touchscreen.tap(open.x + open.width / 2, open.y - 60);
  await expect(dots).toHaveCount(0);
  await expectSheetHeight(page, "man");
  await expect.poll(async () => (await y()).label).toBe("H");

  // Enter puts them away too.
  await openPanelMore(page);
  await letter.fill("U");
  await letter.press("Enter");
  await expect(dots).toHaveCount(0);
  await expectSheetHeight(page, "man");
  await expect.poll(async () => (await y()).label).toBe("U");
});

test("ends a route in one tap from the sheet, with its timing folded", async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);
  await tapManOnPhone(page, "y");
  const sheet = await sheetToRows(page);
  await sheet.getByRole("button", { name: "Edit Over", exact: true }).tap();
  const panel = linePanel(page);
  const endings = panel.getByRole("group", { name: "Ending", exact: true });
  await expect(endings.getByRole("button")).toHaveText([
    "Arrow",
    "Dot",
    "Stop",
  ]);
  await expect(
    panel.getByRole("button", { name: "Timing", exact: true }),
  ).toHaveAttribute("aria-expanded", "false");
  await shot(page, testInfo.outputPath("phone-route.png"));

  // An option picked is the answer, so the sheet drops to show the field.
  await endings.getByRole("button", { name: "Stop" }).tap();
  await expectSheetHeight(page, "closed");
  await expect
    .poll(
      async () =>
        (await storedPlay(page)).paths.find(
          ({ kind, playerId }) => kind === "route" && playerId === "y",
        )?.style.ending,
    )
    .toBe("bar");
  await shot(page, testInfo.outputPath("phone-route-ends-in-a-stop.png"));
});

test("shows every call's name whole in the sheet", async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);
  for (const [id, job] of [
    ["y", "Route"],
    ["y", "Block"],
    ["ol1", "Just him"],
    ["q", "Call"],
  ] as const) {
    await tapManOnPhone(page, id);
    const sheet = await sheetToRows(page);
    await sheet.getByRole("radio", { name: job, exact: true }).tap();
    const calls = await sheet
      .locator(".next-call, .next-action, .next-tree-name, .next-block-tile")
      .evaluateAll((buttons) =>
        buttons
          .filter((button) => button.getClientRects().length > 0)
          .map((button) => {
            const words = document.createRange();
            words.selectNodeContents(button);
            const text = words.getBoundingClientRect();
            const box = button.getBoundingClientRect();
            return {
              name: button.textContent?.trim() ?? "",
              cutOff:
                button.scrollWidth > button.clientWidth ||
                text.left < box.left ||
                text.right > box.right ||
                text.bottom > box.bottom,
              short: box.height < 44,
            };
          }),
      );
    expect(calls.length, `${id}, ${job}`).toBeGreaterThan(3);
    expect(
      calls.filter(({ cutOff, short }) => cutOff || short),
      `${id}, ${job}`,
    ).toEqual([]);
    await shot(
      page,
      testInfo.outputPath(
        `phone-calls-${id}-${job.toLowerCase().replace(" ", "-")}.png`,
      ),
    );
    await closeSheet(page);
    await page.keyboard.press("Escape");
  }
  await expect(phoneSheet(page)).toHaveAttribute("data-height", "closed");
});
