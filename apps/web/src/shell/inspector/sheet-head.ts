import { createContext } from "react";

/**
 * Where the three dots of a panel stand. A phone's sheet names the man in its
 * own head, so his dots go there, beside "Done". Undefined, a panel draws them
 * in its own head. Null, the sheet's head is not on the page yet.
 */
export const SheetHeadEnd = createContext<HTMLElement | null | undefined>(
  undefined,
);
