import type { Locator, Page } from "@playwright/test";

import {
  chooseWorkspaceView,
  expect,
  openViewAndLibrary,
  shellUnderTest,
  test,
} from "./fixtures";
import {
  openLibraryControls,
  showNextSidebar,
  tabBar,
  toPlaybooksPage,
} from "./next-chrome";

/**
 * Issue #68: the shell chooses a docked inspector, a drawer or the reading
 * shell by the width it has; a finger's targets are real, non-overlapping
 * boxes; the library grid reflows; and search does not raise the keyboard.
 * Chromium with touch emulated stands in for iPad Safari here — WebKit and
 * a physical iPad are recorded on the pull request as run or not run.
 *
 * The new shell (#280) checks the same: its tab bar, its rail, its Share
 * and app menu, its panel over the field under 1024 px, its Playbooks page
 * and its browsers, each at the same widths.
 */
const VIEWPORTS = [
  ["iPad landscape 1366", { width: 1366, height: 1024 }],
  ["iPad landscape 1180", { width: 1180, height: 820 }],
  ["iPad landscape 1024", { width: 1024, height: 768 }],
  ["iPad portrait 834", { width: 834, height: 1194 }],
  ["Split View 694", { width: 694, height: 768 }],
  ["Split View 507", { width: 507, height: 768 }],
] as const;

const noHorizontalOverflow = async (page: Page) => {
  const overflow = await page.evaluate(() => {
    const root = document.documentElement;
    return root.scrollWidth - root.clientWidth;
  });
  expect(overflow).toBeLessThanOrEqual(1);
};

const box = async (locator: Locator) => {
  const rect = await locator.boundingBox();
  expect(rect, await locator.evaluate((node) => node.outerHTML)).not.toBeNull();
  return rect!;
};

const overlaps = (
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
) =>
  a.x < b.x + b.width &&
  b.x < a.x + a.width &&
  a.y < b.y + b.height &&
  b.y < a.y + a.height;

for (const [label, viewport] of VIEWPORTS) {
  test.describe(label, () => {
    // The iPad descriptor's touch and mobile emulation, on Chromium.
    test.use({
      viewport,
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 2,
    });

    test("puts the Playbooks page's Help and Settings in 44 px boxes", async ({
      page,
    }) => {
      await page.goto("/");
      if (shellUnderTest === "next") {
        // The new shell keeps Settings and Help in the app menu at the tab
        // bar's left, and the avatar at its right, on every page.
        await toPlaybooksPage(page);
        for (const name of ["Menu", "Account"]) {
          const icon = await box(
            tabBar(page).getByRole("button", { name, exact: true }),
          );
          expect(icon.width).toBeGreaterThanOrEqual(44);
          expect(icon.height).toBeGreaterThanOrEqual(44);
        }
        return;
      }
      await chooseWorkspaceView(page, "Playbooks");
      // The sidebar's two icons stand at the header's end where there is no
      // sidebar (ADR 0074), and a finger gets the same box for each.
      for (const name of ["Help", "Settings"]) {
        const icon = await box(
          page.getByRole("banner").getByRole("button", { name, exact: true }),
        );
        expect(icon.width).toBeGreaterThanOrEqual(44);
        expect(icon.height).toBeGreaterThanOrEqual(44);
      }
    });

    test("keeps the destinations, the play and the selected call reachable", async ({
      page,
    }) => {
      await page.goto("/");
      expect(
        await page.evaluate(() => matchMedia("(pointer: coarse)").matches),
      ).toBe(true);
      await noHorizontalOverflow(page);
      if (shellUnderTest === "next") {
        await newShellReachable(page, viewport);
        return;
      }
      const nav = page.getByRole("navigation", { name: "Workspace views" });
      for (const name of viewport.width < 668 ? [] : ["Editor", "Playbooks"]) {
        const tab = nav.getByRole("button", { name, exact: true });
        await expect(tab).toBeVisible();
        const rect = await box(tab);
        expect(rect.height).toBeGreaterThanOrEqual(44);
        expect(rect.x + rect.width).toBeLessThanOrEqual(viewport.width);
      }
      await expect(
        page.getByRole("img", { name: "Stick — Thunder football play" }),
      ).toBeVisible();

      if (viewport.width < 668) {
        // Below the floor: the phone workspace, straight away.
        await expect(
          page.locator(".chalk-shell.phone-workspace"),
        ).toBeVisible();
        await expect(page.getByText("Read only")).toHaveCount(0);
        await expect(
          page.getByRole("navigation", { name: "Drawing tools" }),
        ).toBeVisible();
        await noHorizontalOverflow(page);
        return;
      }

      const rail = page.getByRole("navigation", { name: "Drawing tools" });
      await expect(rail).toBeVisible();
      // Primary touch actions are at least 44 px and never share a box.
      const rects = [];
      const tools = [];
      for (const button of await rail.getByRole("button").all()) {
        const rect = await box(button);
        rects.push(rect);
        expect(rect.width).toBeGreaterThanOrEqual(44);
        // Text and Trash are the rail's tools (ADR 0052); the collapse
        // control beneath them is chrome, not a primary action.
        if ((await button.getAttribute("aria-label")) !== "Hide the tools") {
          tools.push(rect);
        }
      }
      expect(tools.length).toBeGreaterThanOrEqual(2);
      for (const rect of tools) expect(rect.height).toBeGreaterThanOrEqual(44);
      for (let i = 0; i < rects.length; i += 1) {
        for (let j = i + 1; j < rects.length; j += 1) {
          expect(overlaps(rects[i]!, rects[j]!), `${i} vs ${j}`).toBe(false);
        }
      }
      for (const name of viewport.width < 1024
        ? ["Versions"]
        : ["Present", "Print & export", "Versions"]) {
        const rect = await box(
          page.getByRole("banner").getByRole("button", { name, exact: true }),
        );
        expect(rect.height).toBeGreaterThanOrEqual(44);
        expect(rect.x + rect.width).toBeLessThanOrEqual(viewport.width + 1);
      }

      const inspector = page.getByRole("complementary", {
        name: "Play inspector",
      });
      if (viewport.width >= 1024) {
        await expect(inspector).toBeVisible();
        const field = await box(page.locator("svg.field-diagram").first());
        const panel = await box(inspector);
        expect(overlaps(field, panel)).toBe(false);
      } else {
        // A drawer: closed to begin with, the stub brings it over the field.
        await expect(inspector).toHaveCount(0);
        const stub = page.getByRole("button", { name: "Inspector" });
        expect((await box(stub)).width).toBeGreaterThanOrEqual(44);
        await stub.click();
        await expect(inspector).toBeVisible();
        const panel = await box(inspector);
        expect(panel.x + panel.width).toBeLessThanOrEqual(viewport.width + 1);
        await expect(inspector.getByText("Assignments")).toBeVisible();
        await inspector
          .getByRole("button", { name: "Hide the inspector" })
          .click();
        await expect(inspector).toHaveCount(0);
      }
      await noHorizontalOverflow(page);
    });

    test("reflows the library without raising the keyboard", async ({
      page,
    }) => {
      await page.goto("/");
      if (shellUnderTest === "next") {
        await newShellLibraryReflows(page, viewport);
        return;
      }
      await chooseWorkspaceView(page, "Playbooks");
      const search = page.getByRole("textbox", { name: "Search plays" });
      await expect(search).toBeVisible();
      await expect(search).not.toBeFocused();
      const scroller = page.locator(".playbook-scroll");
      const columns = Number(await scroller.getAttribute("data-grid-columns"));
      const width = (await box(scroller)).width;
      expect(columns).toBeGreaterThanOrEqual(1);
      expect(columns * 200).toBeLessThanOrEqual(width);
      // Every rendered row holds at most that many cards and no card is cut off.
      for (const row of await page.locator(".playbook-virtual-row").all()) {
        expect(await row.locator("[data-play-id]").count()).toBeLessThanOrEqual(
          columns,
        );
      }
      const cards = page.locator("[data-play-id]");
      const ids = await cards.evaluateAll((nodes) =>
        nodes.map((node) => node.getAttribute("data-play-id")),
      );
      expect(new Set(ids).size).toBe(ids.length);
      for (const card of await cards.all()) {
        const rect = await box(card);
        expect(rect.x + rect.width).toBeLessThanOrEqual(viewport.width + 1);
      }
      await search.click();
      await expect(search).toBeFocused();
      await noHorizontalOverflow(page);
    });

    test("gives overlay browsers most of the glass", async ({ page }) => {
      // Below the editor floor the Play is a page, not a dialog over the field.
      if (viewport.width < 668) return;
      await page.goto("/");
      // The formation and the library are sidebar rows (ADR 0058); below
      // the docked floor the sidebar is a drawer its stub brings out. The
      // new shell's rail opens its drawer.
      const openSidebar = async () => {
        if (shellUnderTest === "next") return showNextSidebar(page);
        if (viewport.width < 1024) {
          await page.getByRole("button", { name: "Sidebar" }).click();
        }
        const sidebar = page.getByRole("navigation", { name: "Sidebar" });
        await expect(sidebar).toBeVisible();
        return sidebar;
      };
      let sidebar = await openSidebar();
      await sidebar.getByTitle("Browse formations — ⇧⌘F").click();
      const formations = page.getByRole("dialog", { name: "Formations" });
      await expect(formations).toBeVisible();
      expect((await box(formations)).height).toBeGreaterThanOrEqual(
        viewport.height * 0.85,
      );
      await page.keyboard.press("Escape");
      await expect(formations).toHaveCount(0);

      sidebar = await openSidebar();
      if (shellUnderTest === "next") await openLibraryControls(page);
      else await openViewAndLibrary(page);
      const library = sidebar.getByRole("button", { name: /^Library/ });
      if ((await library.getAttribute("aria-expanded")) === "false") {
        await library.click();
      }
      await sidebar.getByRole("button", { name: "Browse Playbook" }).click();
      const playbook = page.getByRole("dialog", { name: "Playbook" });
      await expect(playbook).toBeVisible();
      expect((await box(playbook)).height).toBeGreaterThanOrEqual(
        viewport.height * 0.85,
      );
      await noHorizontalOverflow(page);
    });
  });
}

/**
 * The new shell at one width: its destinations, the Play, its rail, its
 * Share, Zoom and app menu, and its inspector, all reachable by a finger.
 */
async function newShellReachable(
  page: Page,
  viewport: { width: number; height: number },
) {
  await expect(
    page.getByRole("img", { name: "Stick — Thunder football play" }),
  ).toBeVisible();
  const rail = page.getByRole("navigation", { name: "Drawing tools" });
  if (viewport.width < 668) {
    // Below the floor: the phone bar, which names the Play, straight away.
    await expect(
      tabBar(page).getByRole("heading", { name: "Stick — Thunder" }),
    ).toBeVisible();
    await expect(page.getByText("Read only")).toHaveCount(0);
    await expect(rail).toBeVisible();
    await noHorizontalOverflow(page);
    return;
  }
  for (const name of ["Playbooks", "Game Plans"]) {
    const tab = tabBar(page).getByRole("button", { name, exact: true });
    await expect(tab).toBeVisible();
    const rect = await box(tab);
    expect(rect.height).toBeGreaterThanOrEqual(44);
    expect(rect.x + rect.width).toBeLessThanOrEqual(viewport.width);
  }

  // Every tile on the rail is at least 44 px and none shares a box.
  await expect(rail).toBeVisible();
  const rects = [];
  for (const button of await rail.getByRole("button").all()) {
    const rect = await box(button);
    expect(rect.width).toBeGreaterThanOrEqual(44);
    expect(rect.height).toBeGreaterThanOrEqual(44);
    rects.push(rect);
  }
  expect(rects.length).toBeGreaterThanOrEqual(2);
  for (let i = 0; i < rects.length; i += 1) {
    for (let j = i + 1; j < rects.length; j += 1) {
      expect(overlaps(rects[i]!, rects[j]!), `${i} vs ${j}`).toBe(false);
    }
  }
  // Present and Print are the Share panel's, and Versions the app menu's.
  for (const name of ["Menu", "Share", "Account"]) {
    const rect = await box(
      tabBar(page).getByRole("button", { name, exact: true }),
    );
    expect(rect.height).toBeGreaterThanOrEqual(44);
    expect(rect.x + rect.width).toBeLessThanOrEqual(viewport.width + 1);
  }

  const inspector = page.getByRole("complementary", {
    name: "Play inspector",
  });
  if (viewport.width >= 1024) {
    await expect(inspector).toBeVisible();
    const field = await box(page.locator("svg.field-diagram").first());
    const panel = await box(inspector);
    expect(overlaps(field, panel)).toBe(false);
  } else {
    // Under 1024 px nothing covers the field to begin with. A man picked
    // slides his panel over it (board 10); Escape puts the man down and
    // leaves the Play's Assignments there, which the panel's › hides.
    await expect(inspector).toHaveCount(0);
    await page
      .getByRole("list", { name: "Everything on the field" })
      .getByRole("button", { name: "Y offense player" })
      .press("Enter");
    await expect(inspector).toBeVisible();
    const panel = await box(inspector);
    expect(panel.x + panel.width).toBeLessThanOrEqual(viewport.width + 1);
    await page.keyboard.press("Escape");
    await expect(inspector.getByText("Assignments")).toBeVisible();
    await inspector.getByRole("button", { name: "Hide the inspector" }).click();
    await expect(inspector).toHaveCount(0);
  }
  await noHorizontalOverflow(page);
}

/** The new shell's Playbooks page reflows its cards and leaves search alone. */
async function newShellLibraryReflows(
  page: Page,
  viewport: { width: number; height: number },
) {
  const main = await toPlaybooksPage(page);
  const search = main.getByRole("searchbox", { name: "Search plays" });
  await expect(search).toBeVisible();
  await expect(search).not.toBeFocused();
  const cards = main.locator("[data-play-id]");
  await expect(cards.first()).toBeVisible();
  // Each card is at least 200 px wide and none is cut off by the window.
  for (const card of await cards.all()) {
    const rect = await box(card);
    expect(rect.width).toBeGreaterThanOrEqual(200);
    expect(rect.x + rect.width).toBeLessThanOrEqual(viewport.width + 1);
  }
  const ids = await cards.evaluateAll((nodes) =>
    nodes.map((node) => node.getAttribute("data-play-id")),
  );
  expect(new Set(ids).size).toBe(ids.length);
  await search.click();
  await expect(search).toBeFocused();
  await noHorizontalOverflow(page);
}
