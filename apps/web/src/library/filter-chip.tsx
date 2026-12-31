/** One thing a filter can be set to, and how many of the book it finds. */
export interface FilterChoice {
  readonly value: string;
  readonly name: string;
  /** A second line under the name — what 11 personnel puts on the field. */
  readonly detail?: string;
  readonly count?: number;
}

/** The value that leaves a filter open — every chip starts here. */
export const ANY = "all";
