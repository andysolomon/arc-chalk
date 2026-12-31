import type { PhoneScreen } from "../chrome";

/** What this tab last showed on a phone, kept for a reload (ADR 0096). */
const PHONE_SCREEN_KEY = "chalk.phoneScreen";
/** The Play open on that screen. Only a phone in a Play keeps one. */
const PHONE_PLAY_KEY = "chalk.phonePlay";

/**
 * Where a phone starts. A new tab, or the installed app opened again, starts
 * on the list of Plays. A tab the browser dropped while the Coach was in
 * another app loads again on the Play that was open.
 */
export function readPhoneScreen(): PhoneScreen {
  try {
    return globalThis.sessionStorage.getItem(PHONE_SCREEN_KEY) === "play"
      ? "play"
      : "plays";
  } catch {
    return "plays";
  }
}

/** The Play this tab goes back to, or nothing when it starts on the list. */
export function readPhonePlay(): string | undefined {
  try {
    return globalThis.sessionStorage.getItem(PHONE_PLAY_KEY) ?? undefined;
  } catch {
    return undefined;
  }
}

/** Keeps the screen, and the Play on it, for this tab's next load. */
export function keepPhoneScreen(screen: PhoneScreen, playId: string): void {
  try {
    const storage = globalThis.sessionStorage;
    if (screen === "plays") {
      storage.setItem(PHONE_SCREEN_KEY, "plays");
      storage.removeItem(PHONE_PLAY_KEY);
    } else {
      storage.setItem(PHONE_SCREEN_KEY, "play");
      storage.setItem(PHONE_PLAY_KEY, playId);
    }
  } catch {
    // Without session storage every load starts on the list.
  }
}

/** A window bigger than a phone opens as it always has. */
export function forgetPhonePlay(): void {
  try {
    globalThis.sessionStorage.removeItem(PHONE_PLAY_KEY);
  } catch {
    // Nothing was kept.
  }
}
