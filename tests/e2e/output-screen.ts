import { expect, type Locator, type Page } from "@playwright/test";

import { shellUnderTest } from "./fixtures";

/**
 * Print & export in either shell (W-000030), for the specs that print from
 * it in both. Today's shell opens it from the header's "Print & export"
 * menu and lists each format as a button. The new shell opens it from
 * Share's "Print…" and lists each format as a radio under "Format".
 */

/** Share in the new shell's tab bar, or today's "Print & export" menu. */
export async function openOutputMenu(page: Page): Promise<Locator> {
  if (shellUnderTest === "next") {
    await page
      .getByRole("banner", { name: "Tab bar" })
      .getByRole("button", { name: "Share", exact: true })
      .click();
    const share = page.getByRole("dialog", { name: "Share" });
    await expect(share).toBeVisible();
    return share;
  }
  await page
    .getByRole("banner")
    .getByRole("button", { name: "Print & export", exact: true })
    .click();
  return page.locator(".export-panel");
}

/** Opens Print & export, and returns the screen. */
export async function openPrintExport(page: Page): Promise<Locator> {
  const menu = await openOutputMenu(page);
  await (
    shellUnderTest === "next"
      ? menu.getByRole("menuitem", { name: "Print…" })
      : menu.getByRole("button", { name: "Print preview", exact: true })
  ).click();
  const output = page.getByRole("region", { name: "Print & export" });
  await expect(output).toBeVisible();
  return output;
}

/** Picks a format on the open screen by its name. */
export async function pickFormat(output: Locator, name: string): Promise<void> {
  if (shellUnderTest === "next") {
    await output
      .getByRole("radiogroup", { name: "Format" })
      .getByText(name, { exact: true })
      .click();
    return;
  }
  await output.getByRole("button", { name: new RegExp(`^${name}`) }).click();
}

/** Picks a source on the open screen by its name, such as "Game plan". */
export async function pickSource(output: Locator, name: string): Promise<void> {
  if (shellUnderTest === "next") {
    await output
      .getByRole("radiogroup", { name: "Source" })
      .getByText(name, { exact: true })
      .click();
    return;
  }
  await output.getByRole("radio", { name }).click();
}

/** The paper as it prints. */
export const previewFrame = (page: Page) =>
  page.frameLocator('iframe[title="Preview"]');

/** Opens the current Play's Install page, and returns its preview. */
export async function installPreview(page: Page) {
  const output = await openPrintExport(page);
  await pickFormat(output, "Install page");
  return previewFrame(page);
}

/** Back to the editor from Print & export. */
export async function leavePrintExport(page: Page): Promise<void> {
  const output = page.getByRole("region", { name: "Print & export" });
  await (
    shellUnderTest === "next"
      ? output.getByRole("button", { name: "Back", exact: true })
      : page.getByRole("button", { name: "Back to the editor" })
  ).click();
  await expect(output).toBeHidden();
}

/**
 * A choice in one of the screen's segmented rows, such as Detail's
 * "Coaching": a pressed button in today's shell, a radio in the new one.
 */
export function segment(output: Locator, name: string): Locator {
  return output.getByRole(shellUnderTest === "next" ? "radio" : "button", {
    name,
    exact: true,
  });
}
