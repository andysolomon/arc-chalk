import { STOCK_PLAYBOOK_ID, type Formation } from "@chalk/domain";

/** "1 play", "8 plays": the words every Playbooks page counts in. */
export function playCount(count: number): string {
  return `${count} ${count === 1 ? "play" : "plays"}`;
}

/** How many sets are the Coach's own, for the page's line under its title. */
export function savedSets(formations: readonly Formation[]): number {
  return formations.filter(({ playbookId }) => playbookId !== STOCK_PLAYBOOK_ID)
    .length;
}
