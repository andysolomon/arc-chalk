/** Which shell this load opens: today's, or the redesign's (#280). */
export type Shell = "old" | "next";

const STORAGE_KEY = "chalk.shell";

/**
 * `?shell=next` opens the new shell and this device remembers it;
 * `?shell=old` opens today's shell and forgets it. Any other `shell` value
 * opens today's shell for this load and leaves what the device remembers
 * alone. Without the query, the device's choice holds.
 */
export function shellFromLocation(
  location: Pick<Location, "search">,
  storage: Pick<Storage, "getItem" | "setItem" | "removeItem"> | undefined,
): Shell {
  const asked = new URLSearchParams(location.search).get("shell");
  if (asked === "next") {
    remember(storage, "next");
    return "next";
  }
  if (asked === "old") {
    remember(storage, undefined);
    return "old";
  }
  if (asked !== null) return "old";
  return recall(storage) === "next" ? "next" : "old";
}

function remember(
  storage: Pick<Storage, "setItem" | "removeItem"> | undefined,
  shell: Shell | undefined,
) {
  try {
    if (shell) storage?.setItem(STORAGE_KEY, shell);
    else storage?.removeItem(STORAGE_KEY);
  } catch {
    // A device that refuses storage still opens the shell it asked for.
  }
}

function recall(storage: Pick<Storage, "getItem"> | undefined): string | null {
  try {
    return storage?.getItem(STORAGE_KEY) ?? null;
  } catch {
    return null;
  }
}

/** Local storage, where the page may read it. */
export function deviceStorage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}
