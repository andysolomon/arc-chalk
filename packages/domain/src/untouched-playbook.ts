import { canonicalStringify } from "./canonical";
import { blankPlaybook } from "./default-playbook";
import { playbookSchema, type Playbook } from "./schema";
import {
  STARTER_PLAYBOOK_ID,
  starterPlaybookEnvelope,
} from "./seed-stick-family";

const same = (left: Playbook, right: Playbook) =>
  canonicalStringify(playbookSchema.parse(left)) ===
  canonicalStringify(playbookSchema.parse(right));

/**
 * Whether a Playbook's record is still what Chalk made, with nothing of the
 * Coach's in it: the starter Playbook every device begins with, or a blank
 * one. A device makes a blank one for a Play that arrives before its
 * Playbook does. Sending such a record would replace the one the Coach
 * changed on another device.
 */
export function isUntouchedPlaybook(playbook: Playbook): boolean {
  if (
    playbook.id === STARTER_PLAYBOOK_ID &&
    same(playbook, starterPlaybookEnvelope().playbook)
  ) {
    return true;
  }
  return same(playbook, blankPlaybook(playbook.id, playbook.createdAtMs));
}
