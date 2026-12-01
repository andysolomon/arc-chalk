import type { Page, TestInfo } from "@playwright/test";

import {
  chooseWorkspaceView,
  expect,
  openSeededEditor,
  shellUnderTest,
  test,
} from "./fixtures";
import {
  openPhoneDrawer,
  openPhoneMore,
  phoneBar,
  phonePlaybooks,
} from "./next-phone";

/**
 * ADR 0074 on a phone. The header keeps New play as a plus and sheds
 * Present, Help and Print & export (ADR 0057), so each of them still needs
 * exactly one home: More carries Present, and the drawer's foot carries
 * Print & export, Settings and Help as icons. The Playbooks pages have no drawer,
 * so their header carries Help and Settings where More stood. The test ends
 * on a screenshot of the drawer at a fixed 390×844.
 */
test.use({ viewport: { width: 390, height: 844 } });

test("a phone reaches each control from one place", async ({
  page,
}, testInfo) => {
  test.fixme(
    shellUnderTest === "next",
    "W-000030 (#329): under a finger the drawer's Settings, Shortcuts and Demo are 18 px high, not 44",
  );
  await openSeededEditor(page);
  if (shellUnderTest === "next") {
    await oneHomeInNewShell(page, testInfo);
    return;
  }
  await expect(page.locator("header.topbar.phone-topbar")).toBeVisible();
  const banner = page.getByRole("banner");

  // The plus carries New play's two choices.
  await banner.getByRole("button", { name: "New play", exact: true }).tap();
  const start = page.getByRole("group", { name: "New play" });
  for (const name of [/^New offensive play/, /^New defensive play/]) {
    await expect(start.getByRole("button", { name })).toBeVisible();
  }
  await banner.getByRole("button", { name: "New play", exact: true }).tap();
  await expect(start).toHaveCount(0);

  // More carries what the phone header has no room for, and nothing that
  // lives elsewhere.
  await banner.getByRole("button", { name: "More actions" }).tap();
  const more = page.locator(".more-panel");
  await expect(more.getByRole("button", { name: /^Present/ })).toBeVisible();
  for (const name of [
    /^New offensive play/,
    /^New defensive play/,
    /^Settings/,
    /^Account/,
    /^Game plans/,
    /^Backup/,
  ]) {
    await expect(more.getByRole("button", { name })).toHaveCount(0);
  }
  await banner.getByRole("button", { name: "More actions" }).tap();

  // The drawer's foot: Print & export, Settings and Help, as icons.
  await banner.getByRole("button", { name: "Open the sidebar" }).tap();
  const drawer = page.getByRole("navigation", { name: "Sidebar" });
  const foot = drawer.locator(".sidebar-foot");
  for (const name of ["Print & export", "Settings", "Help"]) {
    const icon = foot.getByRole("button", { name, exact: true });
    await expect(icon).toBeVisible();
    await expect(icon).toHaveText("");
    expect((await icon.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  await expect(
    drawer.getByRole("button", { name: "View & library" }),
  ).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("phone-drawer.png") });

  // Help is a page inside the drawer, and Back returns to the rows.
  await foot.getByRole("button", { name: "Help", exact: true }).tap();
  const help = drawer.getByRole("group", { name: "Help" });
  await expect(
    help.getByRole("button", { name: "Demo — guided tour", exact: true }),
  ).toBeVisible();
  await drawer.getByRole("button", { name: /Back/ }).tap();
  await expect(foot).toBeVisible();
  await drawer.getByRole("button", { name: "Close the sidebar" }).tap();

  // The Playbooks page has no drawer: Help and Settings stand where More
  // stood, and the ≡ that would open nothing is gone.
  await chooseWorkspaceView(page, "Playbooks");
  await expect(
    banner.getByRole("button", { name: "Open the sidebar" }),
  ).toHaveCount(0);
  await expect(
    banner.getByRole("button", { name: "More actions" }),
  ).toHaveCount(0);
  await banner.getByRole("button", { name: "Settings", exact: true }).tap();
  await expect(page.getByRole("dialog", { name: "Settings" })).toBeVisible();
});

/**
 * A phone held sideways has about 330 px under its header — less than Help
 * or a phone's More needs. Each menu scrolls inside itself, so its last
 * entry is reachable and never drawn past the bottom of the glass.
 */
test.describe("held sideways", () => {
  test.use({ viewport: { width: 844, height: 390 } });

  test("keeps every header menu's last entry on the glass", async ({
    page,
  }, testInfo) => {
    await openSeededEditor(page);
    if (shellUnderTest === "next") {
      await sidewaysInNewShell(page, testInfo);
      return;
    }
    const banner = page.getByRole("banner");
    const onGlass = async (selector: string) => {
      const box = (await page.locator(selector).boundingBox())!;
      expect(box.y + box.height).toBeLessThanOrEqual(390);
    };

    // More: Share & assets is its last entry, and it unfolds in place.
    await banner.getByRole("button", { name: "More actions" }).tap();
    await onGlass(".more-panel");
    const share = page.getByRole("button", { name: "Share & assets" });
    await share.scrollIntoViewIfNeeded();
    await expect(share).toBeInViewport();
    await share.tap();
    await expect(page.locator(".share-assets-panel")).toBeVisible();
    await onGlass(".more-panel");
    await banner.getByRole("button", { name: "More actions" }).tap();

    // Help on the Playbooks page: the Command palette is its last entry.
    await chooseWorkspaceView(page, "Playbooks");
    await banner.getByRole("button", { name: "Help", exact: true }).tap();
    await onGlass(".help-panel");
    const palette = page.getByRole("button", {
      name: "Command palette ⌘K",
      exact: true,
    });
    await palette.scrollIntoViewIfNeeded();
    await expect(palette).toBeInViewport();
    await page.screenshot({
      path: testInfo.outputPath("phone-sideways-help.png"),
    });
    await palette.tap();
    await expect(
      page.getByRole("dialog", { name: "Command palette" }),
    ).toBeVisible();
  });
});

/**
 * The new shell (#280, W-000018) on a phone: the drawer's "+" starts a
 * Play, More carries Share, Present, Print & export, Zoom and Account, and
 * the drawer's foot carries Settings, Shortcuts and Demo. Off the editor
 * the narrow tab bar's Menu is the app menu, which carries Settings.
 */
async function oneHomeInNewShell(page: Page, testInfo: TestInfo) {
  const more = await openPhoneMore(page);
  for (const name of ["Present", "Print & export"]) {
    await expect(more.getByRole("menuitem", { name })).toBeVisible();
  }
  for (const name of [/^New play/, /^Settings/, /^Game Plans/, /^Undo/]) {
    await expect(more.getByRole("menuitem", { name })).toHaveCount(0);
  }
  await page.keyboard.press("Escape");
  await expect(more).toBeHidden();

  const drawer = await openPhoneDrawer(page);
  const plus = drawer.getByRole("button", { name: "New play", exact: true });
  await expect(plus).toBeVisible();
  await expect(plus).toHaveText("");
  for (const name of ["Settings", "Shortcuts", "Demo"]) {
    const button = drawer.getByRole("button", { name, exact: true });
    await expect(button).toBeVisible();
    expect((await button.boundingBox())!.height, name).toBeGreaterThanOrEqual(
      44,
    );
  }
  await page.screenshot({ path: testInfo.outputPath("phone-drawer.png") });
  await drawer.getByRole("button", { name: "Close the sidebar" }).tap();

  await phonePlaybooks(page);
  await phoneBar(page).getByRole("button", { name: "Menu", exact: true }).tap();
  await page
    .getByRole("menu", { name: "Menu" })
    .getByRole("menuitem", { name: "Settings" })
    .tap();
  await expect(page.getByRole("dialog", { name: "Settings" })).toBeVisible();
}

/**
 * Held sideways in the new shell: More's last entry, and the app menu's on
 * the Playbooks page, are on the glass, and the command palette opens from
 * the app menu.
 */
async function sidewaysInNewShell(page: Page, testInfo: TestInfo) {
  const onGlass = async (menu: ReturnType<Page["getByRole"]>) => {
    const last = menu.getByRole("menuitem").last();
    await last.scrollIntoViewIfNeeded();
    const box = (await last.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(390);
  };
  const more = await openPhoneMore(page);
  await onGlass(more);
  await page.keyboard.press("Escape");

  await phonePlaybooks(page);
  await phoneBar(page).getByRole("button", { name: "Menu", exact: true }).tap();
  const menu = page.getByRole("menu", { name: "Menu" });
  await onGlass(menu);
  const palette = menu.getByRole("menuitem", { name: /^Command palette/ });
  await palette.scrollIntoViewIfNeeded();
  await expect(palette).toBeInViewport();
  await page.screenshot({
    path: testInfo.outputPath("phone-sideways-help.png"),
  });
  await palette.tap();
  await expect(
    page.getByRole("dialog", { name: "Command palette" }),
  ).toBeVisible();
}
