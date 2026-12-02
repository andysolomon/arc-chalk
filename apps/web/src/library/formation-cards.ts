import {
  COACH_FRONT,
  defensiveFronts,
  defensivePersonnelOf,
  formationFamilies,
  formationGroupOf,
  formationMeta,
  offensivePackageOf,
  type DefensiveCall,
  type Formation,
  type PlayUnit,
} from "@chalk/domain";
import type { PlaySearchProjection } from "@chalk/local-db";

import { countBy } from "./play-filters";

/**
 * One card of the Formations page: a set of the offense or a call of the
 * defense, described the same way so one row of filters reaches both. On
 * offense the group is what the set is called from, the set its family and
 * the package what its personnel puts on the field; on defense the group is
 * the front, the set the coverage, and the personnel Base, Nickel or Dime.
 */
export interface FormationCard {
  readonly id: string;
  readonly unit: PlayUnit;
  readonly name: string;
  readonly playbookId: string;
  readonly group: string;
  readonly set: string;
  readonly setName: string;
  readonly personnel: string;
  readonly package?: string;
  readonly strength?: string;
  readonly description: string;
  readonly favorite: boolean;
  readonly custom: boolean;
  readonly plays: number;
  readonly formation?: Formation;
  readonly call?: DefensiveCall;
}

/** How the chips read once a side of the ball is chosen. */
export const AXIS_NAMES: Record<
  "all" | PlayUnit,
  { readonly group: string; readonly set: string }
> = {
  all: { group: "Formation", set: "Set" },
  offense: { group: "Formation", set: "Set" },
  defense: { group: "Front", set: "Coverage" },
};

const stockGroupOrder = ["Gun", "Pistol", "Empty", "I-Form", "Strong"];

export function groupRank(card: FormationCard): number {
  if (card.unit === "defense") {
    const at = defensiveFronts.indexOf(card.group);
    return 100 + (at < 0 ? defensiveFronts.length : at);
  }
  const at = stockGroupOrder.indexOf(card.group);
  return at < 0 ? stockGroupOrder.length : at;
}

/**
 * Every card of the Formations page: the sets, each with how many of these
 * Plays stand in it, then the defense's calls. Both shells draw these.
 */
export function formationCards({
  calls,
  favoriteCallIds = [],
  favoriteFormationIds = [],
  formations,
  members,
}: {
  calls: readonly DefensiveCall[];
  favoriteCallIds?: readonly string[];
  favoriteFormationIds?: readonly string[];
  formations: readonly Formation[];
  members: readonly PlaySearchProjection[];
}): readonly FormationCard[] {
  const playsIn = countBy(members, (member) => member.formationId);
  const starredSets = new Set(favoriteFormationIds);
  const starredCalls = new Set(favoriteCallIds);
  const families = new Map(
    formationFamilies.map((family) => [family.key, family]),
  );
  const sets = formations.map((formation): FormationCard => {
    const meta = formationMeta(formation.slots, {
      personnelLabel: formation.personnelLabel,
      strength: formation.strength,
    });
    const family = formation.family ?? "custom";
    return {
      id: formation.id,
      unit: "offense",
      name: formation.name,
      playbookId: formation.playbookId,
      group: formationGroupOf(formation),
      set: family,
      setName: families.get(family)?.shortName ?? family,
      personnel: meta.personnelLabel,
      package: offensivePackageOf(meta.personnelLabel),
      strength: meta.strength,
      description: formation.description,
      favorite: starredSets.has(formation.id),
      custom: family === "custom",
      plays: playsIn.get(formation.id) ?? 0,
      formation,
    };
  });
  const defenses = calls.map((call): FormationCard => {
    // A front the Coach saved has no coverage of its own; it is his.
    const coverage = call.coverage || COACH_FRONT;
    return {
      id: call.formation.id,
      unit: "defense",
      name: call.formation.name,
      playbookId: call.formation.playbookId,
      group: call.front,
      set: coverage,
      setName: coverage,
      personnel: defensivePersonnelOf(call.front),
      description: call.formation.description,
      favorite: starredCalls.has(call.formation.id),
      custom: call.front === COACH_FRONT,
      plays: 0,
      call,
    };
  });
  return [...sets, ...defenses];
}
