import type { Locator, Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import {
  openFormations,
  openPlayDetails,
  openPresent,
  openSharePanel,
  sidebar,
  tabBar,
} from "./next-chrome";
import { openNextEditor } from "./next-game-plans";
import { inspector, renamePlay } from "./next-inspector";
import { openPlayByName, toPlaybooks } from "./next-library";

/**
 * The polish pass: names that end, tabs that keep the open Play's name, text
 * that stays in its box and can be read, one theme on every screen, a shadow
 * defense that sits back, dialogs that hold still, and names where there
 * were none. Each test names the fault it catches and ends with a
 * screenshot.
 */
test.use({ viewport: { width: 1440, height: 900 } });
test.skip(
  ({ isMobile }) => isMobile,
  "The tab bar, the inspector and these dialogs are a desk's.",
);

const man = (page: Page, name: string) =>
  page.locator(`[aria-label="${name}"][data-scene-player]`);

/** The names among these that are cut short with an ellipsis. */
const cutShort = (marks: Locator) =>
  marks.evaluateAll((nodes) =>
    nodes
      .filter((node) => node.scrollWidth > node.clientWidth + 1)
      .map((node) => node.textContent ?? ""),
  );

/** WCAG contrast of an element's text against the first solid ground under it. */
const contrast = (mark: Locator) =>
  mark.evaluate((node) => {
    const rgb = (color: string) => (color.match(/[\d.]+/g) ?? []).map(Number);
    const luminance = ([r, g, b]: number[]) => {
      const channel = (value: number) => {
        const s = value / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * channel(r!) + 0.7152 * channel(g!) + 0.0722 * channel(b!);
    };
    let ground: number[] | undefined;
    for (
      let under: Element | null = node;
      under && !ground;
      under = under.parentElement
    ) {
      const color = rgb(getComputedStyle(under).backgroundColor);
      if (color.length === 3 || (color[3] ?? 0) >= 1) ground = color;
    }
    const a = luminance(rgb(getComputedStyle(node).color));
    const b = luminance(ground ?? [255, 255, 255]);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  });

async function putOnDefense(page: Page, name: string): Promise<void> {
  await page.keyboard.press("Control+Shift+d");
  const browser = page.getByRole("dialog", { name: "Defenses" });
  await expect(browser).toBeVisible();
  await browser.getByRole("textbox", { name: "Search defenses" }).fill(name);
  await browser.getByText(name, { exact: true }).click();
  await expect(browser).toBeHidden();
}

test("quick calls and the Reset row show their whole names", async ({
  page,
}, testInfo) => {
  await openNextEditor(page);

  // "Sprint out l…" and "Sprint out …" were left and right, and nobody
  // could tell which.
  await man(page, "Q offense player").click({ force: true });
  const calls = inspector(page).locator(".next-call");
  await expect(calls.filter({ hasText: "Sprint out left" })).toBeVisible();
  expect(await cutShort(calls)).toEqual([]);
  await page.screenshot({ path: testInfo.outputPath("quarterback-calls.png") });

  // "Reset to Gun Trips …" lost the word that says which side.
  await page.keyboard.press("Escape");
  await openFormations(page);
  await page
    .getByRole("dialog", { name: "Formations" })
    .getByText("Gun Trips Right", { exact: true })
    .click();
  const details = await openPlayDetails(page);
  const reset = details.getByRole("button", {
    name: "Reset offense to Gun Trips Right",
  });
  await expect(reset).toBeVisible();
  expect(await cutShort(reset)).toEqual([]);
  await page.screenshot({ path: testInfo.outputPath("reset-row.png") });
});

test("the open Play's tab shows its whole name among many", async ({
  page,
}, testInfo) => {
  await openNextEditor(page);
  await renamePlay(page, "Goal Line Dive, the one we always run on third");
  for (const name of [
    "Four Verticals",
    "Outside Zone — Pull",
    "Cover 3 — Fire Zone",
    "Stick — Thunder — Red zone",
    "Stick — Thunder — Gun Trips Right",
    "Stick — Thunder — Gun Doubles Left",
    "Stick — Thunder — Gun Doubles Right",
  ]) {
    await openPlayByName(page, name);
  }
  // The open tab used to read "B.." while a long name kept 210 pixels.
  await openPlayByName(page, "Four Verticals");
  const strip = tabBar(page).getByRole("navigation", { name: "Open Plays" });
  const open = strip.locator('[aria-current="page"]');
  await expect(open).toContainText("Four Verticals");
  expect(await cutShort(open.locator(".kit-tab-name"))).toEqual([]);

  const widths = await strip
    .locator(".next-tab:not([aria-current])")
    .evaluateAll((tabs) =>
      tabs.map((tab) => Math.round(tab.getBoundingClientRect().width)),
    );
  expect(widths).toHaveLength(7);
  expect(Math.max(...widths)).toBeLessThanOrEqual(168);
  expect(Math.min(...widths)).toBeGreaterThanOrEqual(96);

  // The open tab is inside the part of the row that shows.
  const edges = await strip.evaluate((row) => {
    const tab = row.querySelector('[aria-current="page"]')!;
    const a = row.getBoundingClientRect();
    const b = tab.getBoundingClientRect();
    return { left: b.left - a.left, right: a.right - b.right };
  });
  expect(edges.left).toBeGreaterThanOrEqual(-1);
  expect(edges.right).toBeGreaterThanOrEqual(-1);
  await page.screenshot({ path: testInfo.outputPath("eight-tabs.png") });
});

test("Shortcuts keeps every key inside its own row", async ({
  page,
}, testInfo) => {
  await openNextEditor(page);
  await page.keyboard.press("?");
  const shortcuts = page.getByRole("dialog", { name: "Keyboard shortcuts" });
  await expect(shortcuts).toBeVisible();

  // Long keys used to leave the dialog on the right and run over the next
  // column.
  const strays = await shortcuts.locator(".shortcut-row").evaluateAll((rows) =>
    rows.flatMap((row) => {
      const box = row.getBoundingClientRect();
      return [...row.children]
        .filter((part) => {
          const at = part.getBoundingClientRect();
          return at.left < box.left - 1 || at.right > box.right + 1;
        })
        .map((part) => part.textContent ?? "");
    }),
  );
  expect(strays).toEqual([]);
  await page.screenshot({ path: testInfo.outputPath("shortcuts.png") });
});

test("the Print source keeps its label beside a long Play name", async ({
  page,
}, testInfo) => {
  await openNextEditor(page);
  await renamePlay(
    page,
    "Goal Line Dive, the one we always run on third and short",
  );
  const share = await openSharePanel(page);
  await share
    .getByRole("menu", { name: "Present, print and export" })
    .getByRole("menuitem", { name: /^Print/ })
    .click();
  const screen = page.getByRole("region", { name: "Print & export" });
  await expect(screen).toBeVisible();

  // The name used to push "Current play" out and then leave the row.
  const row = screen
    .getByRole("radiogroup", { name: "Source" })
    .locator(".pe-radio")
    .filter({ hasText: "Current play" });
  const label = row.locator(".pe-radio-label");
  await expect(label).toHaveText("Current play");
  expect(await cutShort(label)).toEqual([]);
  const inside = await row.evaluate((node) => {
    const box = node.getBoundingClientRect();
    return [...node.children].every((part) => {
      const at = part.getBoundingClientRect();
      return at.left >= box.left - 1 && at.right <= box.right + 1;
    });
  });
  expect(inside).toBe(true);
  await page.screenshot({ path: testInfo.outputPath("print-source.png") });
});

for (const theme of ["dark", "light"] as const) {
  test(`"No block yet" and its arrow can be read in the ${theme} theme`, async ({
    page,
  }, testInfo) => {
    await openNextEditor(page);
    await page.evaluate((chosen) => {
      localStorage.setItem("chalk.theme", chosen);
      window.dispatchEvent(new Event("chalk-theme-change"));
    }, theme);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);

    // These were 2.4 to 1 against the panel. Text needs 4.5 to 1.
    const empty = inspector(page).locator(".roster-summary.empty").first();
    await expect(empty).toHaveText(/^No (assignment|block|route) yet$/);
    expect(await contrast(empty)).toBeGreaterThanOrEqual(4.5);
    expect(
      await contrast(inspector(page).locator(".roster-chevron").first()),
    ).toBeGreaterThanOrEqual(4.5);
    await page.screenshot({
      path: testInfo.outputPath(`roster-${theme}.png`),
    });
  });
}

test("cards are paper in the light theme, and Present is dark in the dark theme", async ({
  page,
}, testInfo) => {
  await openNextEditor(page);

  // Present used to show white paper inside a dark shell.
  const present = await openPresent(page);
  const ground = await present
    .locator(".field-paper")
    .evaluate((node) => getComputedStyle(node).fill);
  expect(ground).toBe("rgb(20, 20, 21)");
  await page.screenshot({ path: testInfo.outputPath("present-dark.png") });
  await page.keyboard.press("Escape");
  await expect(present).toBeHidden();

  // A Playbook card used to stay black on a light page.
  await page.evaluate(() => {
    localStorage.setItem("chalk.theme", "light");
    window.dispatchEvent(new Event("chalk-theme-change"));
  });
  const main = await toPlaybooks(page);
  const art = main.locator(".pb-play-thumb img").first();
  await expect(art).toBeVisible();
  const turf = await art.evaluate(async (image) => {
    const svg = await (await fetch((image as HTMLImageElement).src)).text();
    return /<rect[^>]*fill="([^"]+)"/.exec(svg)?.[1];
  });
  expect(turf).toBe("#ffffff");
  await page.screenshot({ path: testInfo.outputPath("cards-light.png") });
});

test("a note's panel is laid out in the rows the other panels use", async ({
  page,
}, testInfo) => {
  await openNextEditor(page);
  await page
    .locator("[data-scene-label]")
    .filter({ hasText: "MAX SPLIT +4" })
    .click({ force: true });
  const panel = inspector(page).getByRole("region", {
    name: "Text panel",
    exact: true,
  });
  await expect(panel.getByRole("textbox", { name: "Label text" })).toHaveValue(
    "MAX SPLIT +4",
  );
  // Its words, then what it means, then one row that folds how it looks.
  await expect(panel.getByRole("region")).toHaveCount(2);
  await expect(
    panel.getByRole("button", { name: "Size, box and color", exact: true }),
  ).toHaveAttribute("aria-expanded", "false");

  // "Coaching point" used to break onto two lines in a third of the row.
  const meanings = panel
    .getByRole("group", { name: "Meaning", exact: true })
    .getByRole("button");
  await expect(meanings).toHaveCount(6);
  expect(await cutShort(meanings)).toEqual([]);
  const heights = await meanings.evaluateAll((buttons) =>
    buttons.map((button) => Math.round(button.getBoundingClientRect().height)),
  );
  expect(new Set(heights).size).toBe(1);
  await page.screenshot({ path: testInfo.outputPath("note-panel.png") });
});

test("the shadow defense sits back, and no route name lands on a man", async ({
  page,
}, testInfo) => {
  await openNextEditor(page);
  await putOnDefense(page, "4-3 Cover 3");
  await expect(page.locator("[data-scene-player]")).toHaveCount(22);

  // Both units used to be drawn in the same white line.
  const defenders = page.locator(
    '[data-scene-player][data-scene-unit="defense"]',
  );
  await expect(defenders).toHaveCount(11);
  for (const opacity of await defenders.evaluateAll((men) =>
    men.map((node) => node.getAttribute("opacity")),
  )) {
    expect(opacity).toBe("0.5");
  }
  await expect(
    page.locator('[data-scene-player][data-scene-unit="offense"]').first(),
  ).toHaveAttribute("opacity", "1");

  // A corner used to sit on the word that names a route.
  const landed = await page.evaluate(() => {
    const boxes = (selector: string) =>
      [...document.querySelectorAll(selector)].map((node) => ({
        name: node.textContent ?? "",
        box: node.getBoundingClientRect(),
      }));
    const men = boxes("[data-scene-player] > :is(circle, rect, path, ellipse)");
    return boxes(".route-coaching text")
      .filter(({ box }) =>
        men.some(
          (other) =>
            box.left < other.box.right - 1 &&
            other.box.left < box.right - 1 &&
            box.top < other.box.bottom - 1 &&
            other.box.top < box.bottom - 1,
        ),
      )
      .map(({ name }) => name);
  });
  expect(landed).toEqual([]);
  await page.screenshot({ path: testInfo.outputPath("shadow-sits-back.png") });

  // A picked defender comes forward to be worked on.
  await defenders.first().click({ force: true });
  await expect(defenders.first()).toHaveAttribute("opacity", "1");
  await page.screenshot({ path: testInfo.outputPath("shadow-man-picked.png") });
});

test("Formations holds its height while a search narrows it", async ({
  page,
}, testInfo) => {
  await openNextEditor(page);
  const browser = await openFormations(page);
  const height = async () => Math.round((await browser.boundingBox())!.height);
  const full = await height();

  // The dialog used to shrink and jump as a search found less.
  await browser.getByRole("textbox").first().fill("zzq");
  await expect(browser.locator(".browser-card")).toHaveCount(0);
  expect(await height()).toBe(full);

  // "PERSONNEL" used to touch the chip beside it.
  const gap = await browser
    .locator(".browser-filter")
    .first()
    .evaluate((row) => {
      const label = row.querySelector("span")!;
      const chips = row.querySelector(".browser-chips")!;
      const range = document.createRange();
      range.selectNodeContents(label);
      return (
        chips.getBoundingClientRect().left - range.getBoundingClientRect().right
      );
    });
  expect(gap).toBeGreaterThanOrEqual(8);
  await page.screenshot({ path: testInfo.outputPath("formations-steady.png") });
});

test("linemen have names, an off card says why, and a defensive Play shows its call", async ({
  page,
}, testInfo) => {
  await openNextEditor(page);

  // A screen reader used to hear every lineman as "player offense player".
  for (const spot of ["LT", "LG", "C", "RG", "RT"]) {
    await expect(man(page, `${spot} offense player`)).toHaveCount(1);
  }
  await expect(man(page, "player offense player")).toHaveCount(0);

  // A defensive row and card used to say "Defense" and not the call.
  await openPlayByName(page, "Cover 3 — Fire Zone");
  await putOnDefense(page, "4-3 Cover 3");
  const row = sidebar(page)
    .getByRole("listitem")
    .filter({ hasText: "Cover 3 — Fire Zone" });
  await expect(row).toContainText("4-3 Cover 3");
  await page.screenshot({ path: testInfo.outputPath("defensive-row.png") });

  // One linebacker card used to be off with no reason given. A nickel has
  // no Sam to send.
  await putOnDefense(page, "Nickel Cover 2");
  await expect(row).toContainText("Nickel Cover 2");
  await inspector(page).locator('[data-unit-call="linebackers"]').click();
  const picker = page.getByRole("dialog", { name: "Linebacker calls" });
  await expect(picker).toBeVisible();
  const off = picker.locator(".call-card:disabled");
  await expect(off.first()).toBeVisible();
  for (const card of await off.all()) {
    await expect(card.locator(".call-card-why")).toHaveText(
      /^No (Mike|Will|Sam|linebackers) on the field$/,
    );
  }
  await page.screenshot({ path: testInfo.outputPath("off-card-says-why.png") });
});
