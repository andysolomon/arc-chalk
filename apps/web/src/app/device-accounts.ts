import { unlessBrowserRefuses } from "@chalk/local-db";

/**
 * Each account that signs in on a device has its own local database there
 * (ADR 0103), so one account's Plays, unsent changes and place in the
 * cloud's list of changes never mix with another's. This is the list of
 * those databases. The first is the one Chalk opens.
 *
 * The first account keeps the database the device had before anyone signed
 * in, with what was drawn in it.
 */
const KEY = "chalk.accounts";
const FIRST_DATABASE = "chalk-production-beta";
const SWITCHED_KEY = "chalk.accountSwitched";

interface Kept {
  readonly database: string;
  readonly coachId: string;
}

function isKept(value: unknown): value is Kept {
  if (typeof value !== "object" || value === null) return false;
  const { database, coachId } = value as Record<string, unknown>;
  return (
    typeof database === "string" &&
    database.startsWith(FIRST_DATABASE) &&
    typeof coachId === "string" &&
    coachId !== ""
  );
}

function read(): readonly Kept[] {
  return unlessBrowserRefuses(() => {
    try {
      const list: unknown = JSON.parse(
        globalThis.localStorage.getItem(KEY) ?? "[]",
      );
      return Array.isArray(list) ? list.filter(isKept) : [];
    } catch (error) {
      if (error instanceof SyntaxError) return [];
      throw error;
    }
  }, []);
}

/** Whether the browser kept the list. One that refuses storage does not. */
function write(list: readonly Kept[]): boolean {
  const text = JSON.stringify(list);
  return unlessBrowserRefuses(() => {
    globalThis.localStorage.setItem(KEY, text);
    return globalThis.localStorage.getItem(KEY) === text;
  }, false);
}

/** This page's database. Another tab can change the list, but not this. */
export const openedDatabase = read()[0]?.database ?? FIRST_DATABASE;

const others = (list: readonly Kept[]) =>
  list.filter(({ database }) => database !== openedDatabase);

/** The account this page's database was made for, as far as the list says. */
export function openedFor(): string | undefined {
  return read().find(({ database }) => database === openedDatabase)?.coachId;
}

/** Whether this device keeps the Playbooks of an account other than this page's. */
export function keepsAnotherAccount(): boolean {
  return others(read()).length > 0;
}

/** This page's database is this account's, and the one Chalk opens next. */
export function keepOpenedFor(coachId: string): void {
  write([{ database: openedDatabase, coachId }, ...others(read())]);
}

/**
 * Chalk opens this account's database from the next load on, and keeps the
 * one that is open for `owner`. False when the browser would not remember
 * it, and then nothing has changed.
 */
export function openNextFor(coachId: string, owner: string): boolean {
  const rest = others(read());
  const theirs = rest.find((kept) => kept.coachId === coachId) ?? {
    database: `${FIRST_DATABASE}.${coachId}`,
    coachId,
  };
  if (theirs.database === openedDatabase) return false;
  return write([
    theirs,
    { database: openedDatabase, coachId: owner },
    ...rest.filter(({ database }) => database !== theirs.database),
  ]);
}

/** This page's database is gone. Chalk opens another account's next, if one is kept. */
export function forgetOpened(): void {
  write(others(read()));
}

/** Reloads into the database `openNextFor` chose, with Account showing. */
export function reloadIntoAccount(): void {
  unlessBrowserRefuses(
    () => globalThis.sessionStorage.setItem(SWITCHED_KEY, "1"),
    undefined,
  );
  window.location.reload();
}

/**
 * Whether this page came up because an account was switched. The Coach was
 * on the Account page, so it opens there and says whose Plays these are.
 */
export const accountSwitched = unlessBrowserRefuses(() => {
  const switched = globalThis.sessionStorage.getItem(SWITCHED_KEY) !== null;
  globalThis.sessionStorage.removeItem(SWITCHED_KEY);
  return switched;
}, false);
