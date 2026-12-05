import type { Page } from "@playwright/test";

/**
 * Hands the page a browser install offer, as Chrome's
 * `beforeinstallprompt` does, and counts each time Chalk shows the prompt.
 * The Coach accepts it.
 */
export async function offerInstall(page: Page): Promise<void> {
  await page.evaluate(() => {
    const offer = new Event("beforeinstallprompt", { cancelable: true });
    const counted = window as unknown as { installPrompts?: number };
    counted.installPrompts = 0;
    Object.assign(offer, {
      prompt: () => {
        counted.installPrompts = (counted.installPrompts ?? 0) + 1;
        return Promise.resolve();
      },
      userChoice: Promise.resolve({ outcome: "accepted", platform: "web" }),
    });
    window.dispatchEvent(offer);
  });
}

/** How many times Chalk has shown the browser's install prompt. */
export const installPrompts = (page: Page): Promise<number> =>
  page.evaluate(
    () =>
      (window as unknown as { installPrompts?: number }).installPrompts ?? 0,
  );
