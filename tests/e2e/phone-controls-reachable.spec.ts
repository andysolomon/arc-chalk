import { type Locator, type Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import {
  newPhonePlay,
  backToPlays,
  openPhoneDetails,
  openPhoneMore,
  openPhoneSettings,
  phonePlaybooks,
  phoneSheet,
  zoomField,
  sheetSettled,
  sheetToRows,
  tapManOnPhone,
} from "./next-phone";
import { expectReachable } from "./reachable";
import { openFold } from "./next-inspector";

/**
 * Every control on every phone screen can be reached by a finger. A dozen
 * phone fixes were one mistake. A control landed past the edge of the glass,
 * as zoom did at a negative x in #102 and More off the bottom of a sideways
 * phone in #193. Or it landed under another layer, as More did under the
 * sheet in #139 and the Select and Hand pill on the field in #220. This
 * opens each screen at each phone width and checks every control it shows.
 * The next one fails here and names the control, the screen, the width,
 * what covers it or which edge it crosses, and the fix.
 *
 * Each test ends on a screenshot of its screen open, on the seeded
 * "Stick — Thunder" at a fixed viewport, so a rerun draws the same picture.
 */

const VIEWPORTS = [
  { name: "360", width: 360, height: 780 },
  // A 390 px iPhone at the height Safari leaves it once its bars are drawn,
  // the shortest upright glass the app is held to.
  { name: "390", width: 390, height: 664 },
  { name: "430", width: 430, height: 932 },
  { name: "844-sideways", width: 844, height: 390 },
] as const;

interface Screen {
  readonly name: string;
  /** Opens the screen from the editor at rest, and returns its root. */
  readonly open: (page: Page) => Promise<Locator | null>;
  /** Nothing open and the field at Fit, so no control may float over it. */
  readonly atRest?: boolean;
}

const tool = (page: Page, name: string | RegExp) =>
  page.getByRole("navigation", { name: "Drawing tools" }).getByRole("button", {
    name,
  });

const dialog = (
  opener: (page: Page) => Locator,
  name: string,
): Screen["open"] => {
  return async (page) => {
    await opener(page).tap();
    const found = page.getByRole("dialog", { name });
    await expect(found).toBeVisible();
    return found;
  };
};

/**
 * The sheet's "All 11" list scrolls inside a box taller than the part
 * of the sheet on the glass, so reachable.ts takes its lower rows for out
 * of view. A drag scrolls the list as far as its last row, and this does
 * the same: each row is scrolled up to the sheet's foot if it needs it,
 * and the point at its middle must be the row.
 */
async function expectRowsReachable(page: Page): Promise<void> {
  const misses = await phoneSheet(page).evaluate((sheet) => {
    const list = sheet.querySelector<HTMLElement>("[data-sheet-list]");
    const frame = sheet.closest(".next-sheet-frame");
    if (!list || !frame) return ["The sheet has no list."];
    const foot = Math.min(
      frame.getBoundingClientRect().bottom,
      document.documentElement.clientHeight,
    );
    const missed: string[] = [];
    for (const row of list.querySelectorAll<HTMLElement>("button")) {
      const over = row.getBoundingClientRect().bottom - foot;
      if (over > 0) list.scrollTop += Math.ceil(over);
      const box = row.getBoundingClientRect();
      const hit = document.elementFromPoint(
        box.left + box.width / 2,
        box.top + box.height / 2,
      );
      if (box.bottom > foot + 0.5 || !hit || !row.contains(hit)) {
        missed.push(
          `${row.textContent ?? "a row"}: bottom ${Math.round(box.bottom)}, foot ${Math.round(foot)}, hit ${hit?.className ?? "nothing"}`,
        );
      }
    }
    list.scrollTop = 0;
    return missed;
  });
  expect(misses, "rows of All 11 a finger cannot reach").toEqual([]);
}

/**
 * The screens on a phone (W-000018): the bar, the list of Plays, Play details,
 * More, the Share sheet, one sheet at "All 11" and at a man's rows, the tool row's
 * browsers, the Arrange menu, the Text panel, the field zoomed in with its
 * shortcut, the Playbooks page and Settings.
 */
const SCREENS: readonly Screen[] = [
  {
    name: "the editor at rest",
    open: () => Promise.resolve(null),
    atRest: true,
  },
  {
    name: "the list of Plays",
    open: backToPlays,
  },
  { name: "Play details", open: openPhoneDetails },
  {
    name: "Play details' Library popover",
    open: async (page) => {
      const drawer = await openPhoneDetails(page);
      await drawer.getByRole("button", { name: /^Library,/ }).tap();
      const popover = drawer.getByRole("group", { name: "Library" });
      await expect(popover).toBeVisible();
      return popover;
    },
  },
  { name: "More", open: openPhoneMore },
  {
    name: "the Share sheet",
    open: async (page) => {
      const more = await openPhoneMore(page);
      await more.getByRole("menuitem", { name: "Share…" }).tap();
      const share = page.getByRole("dialog", { name: "Share" });
      await expect(share).toBeVisible();
      return share;
    },
  },
  {
    name: "the sheet at All 11",
    open: async (page) => {
      await phoneSheet(page).getByRole("button", { name: "Show all 11" }).tap();
      await expect(phoneSheet(page)).toHaveAttribute("data-height", "all");
      await sheetSettled(page);
      await expectRowsReachable(page);
      // The rows are checked above; the head is checked as any screen is.
      return phoneSheet(page).locator(".next-sheet-head");
    },
  },
  {
    name: "a man's rows",
    open: async (page) => {
      await tapManOnPhone(page, "z");
      return sheetToRows(page);
    },
  },
  {
    name: "a man's quick calls",
    // There is no tray: his calls are in his Route row.
    open: async (page) => {
      await tapManOnPhone(page, "z");
      await expect(
        page.getByRole("navigation", { name: "Quick calls" }),
      ).toHaveCount(0);
      const sheet = await sheetToRows(page);
      await openFold(sheet, "Route");
      const calls = sheet.getByRole("group", { name: "Quick routes" });
      await calls.scrollIntoViewIfNeeded();
      return calls;
    },
  },
  {
    name: "the Formations browser",
    open: dialog(
      (page) => tool(page, /^Add or change the formation/),
      "Formations",
    ),
  },
  {
    name: "the Defenses browser",
    open: dialog((page) => tool(page, /^Add a shadow defense/), "Defenses"),
  },
  {
    name: "the Concepts browser",
    open: dialog((page) => tool(page, "Add or change the concept"), "Concepts"),
  },
  {
    name: "the Arrange menu",
    open: async (page) => {
      const browser = await newPhonePlay(page);
      await browser.getByText("Gun Doubles Right", { exact: true }).tap();
      await expect(browser).toBeHidden();
      await page.keyboard.press("ControlOrMeta+a");
      const toolbar = page.getByRole("toolbar", {
        name: "Selected player actions",
      });
      await toolbar.getByRole("button", { name: "Arrange", exact: true }).tap();
      const menu = toolbar.getByRole("group", { name: "Arrange" });
      await expect(menu).toBeVisible();
      return menu;
    },
  },
  {
    name: "the Text panel",
    open: async (page) => {
      await tool(page, "Text — T").tap();
      const field = (await page.locator("svg.field-diagram").boundingBox())!;
      await page.touchscreen.tap(
        field.x + field.width / 2,
        field.y + field.height * 0.12,
      );
      await expect(phoneSheet(page)).toHaveAttribute("data-height", "man");
      await expect(
        phoneSheet(page).getByRole("textbox", { name: "Label text" }),
      ).toBeVisible();
      await sheetSettled(page);
      return phoneSheet(page);
    },
  },
  {
    name: "the field zoomed in",
    open: async (page) => {
      const before = await page
        .locator("svg.field-diagram")
        .getAttribute("viewBox");
      await zoomField(page, "in");
      await zoomField(page, "in");
      await expect(page.locator("svg.field-diagram")).not.toHaveAttribute(
        "viewBox",
        before!,
      );
      return null;
    },
  },
  {
    name: "the Playbooks page",
    open: async (page) => {
      await phonePlaybooks(page);
      return null;
    },
  },
  {
    name: "Settings",
    open: openPhoneSettings,
  },
];

for (const viewport of VIEWPORTS) {
  test.describe(`at ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    for (const screen of SCREENS) {
      test(`every control on ${screen.name} can be reached`, async ({
        page,
      }, testInfo) => {
        await page.goto("/?seed=starter");
        await expect(page.locator(".chalk-shell.phone-workspace")).toBeVisible({
          timeout: 30_000,
        });
        await expect(page.locator("[data-scene-player]")).toHaveCount(11);
        const where = `${screen.name} at ${viewport.width}×${viewport.height}`;
        const root = await screen.open(page);
        await expectReachable(page, root, where, { field: screen.atRest });
        await page.screenshot({
          path: testInfo.outputPath(
            `${viewport.name}-${screen.name.replaceAll(" ", "-")}.png`,
          ),
        });
      });
    }
  });
}
