---
status: accepted
amends: 0053-offense-or-defense-with-a-shadow, 0075-the-defense-is-called-by-unit
---

# A shadow defense takes its unit calls on an offensive Play

ADR 0075 gave the defense a call for its coverage, its front and its linebackers. Only a defensive Play showed the three rows. On an offensive Play a Coach could put on a shadow defense and adjust where it stood, but to change Cover 3 to Cover 2 he picked another defense or gave each man a job by hand.

Product request (2027-01-01): a Coach who adds a shadow defense to an offensive Play wants to add a defensive concept to it quickly, for the line, the linebackers and the secondary.

## Decision

**The rows follow the defense, not the Play.** While a shadow defense is on the field, the panel beside it has a "Shadow defense" group with the "Coverage", "Front" and "Linebackers" rows. Each opens the same calls it opens on a defensive Play, and each call does the same thing.

**The group stands under the offense's men.** The offense's own calls stay at the top. "Protection adjustments" (ADR 0115) is over the group and "Defensive adjustments" is under it, so each is with the side it changes. On a phone the group is a card in "All 11", in the same order.

**A hidden shadow has no rows.** ADR 0053 keeps an edit from changing what the Coach cannot see. `H` brings the shadow back and its rows with it.

**A picture of a call shows the men it is given to at full strength.** A Play's picture draws its shadow faint. The cards for a shadow defense's calls do not.

## Consequences

- Saved Plays need no migration. A Play of either unit could already hold unit calls, and a stock defense put on an offensive Play already set its coverage.
- The rail's play call stays the offense's concept on an offensive Play (ADR 0078).
- The count of men with a job, the open zone warning and the name on a phone's "All 11" button stay about the Play's own unit.

## Evidence

`tests/e2e/shadow-unit-calls.spec.ts` gives a shadow defense all three calls, checks that the offense did not change, takes a call off, undoes it and hides the shadow. `tests/e2e/phone-shadow-unit-calls.spec.ts` gives the three calls on a phone.
