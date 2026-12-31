import { stockFormations } from "./formation-catalogue";
import type { Concept, Formation, PlayDocument, Playbook } from "./schema";

/**
 * A Play as a Playbook on this device can hold it. A Play names the Concept,
 * the set and the Play Type it was made with. Another device may have sent the
 * Play before one of those, and a Coach may have removed the set since. The
 * Playbook then opens with that link left off. The stored Play keeps it, so
 * it is back once the record is (ADR 0109).
 */
export function withoutMissingLinks(
  play: PlayDocument,
  book: {
    readonly playbook: Playbook;
    readonly concepts: readonly Concept[];
    readonly formations: readonly Formation[];
  },
): PlayDocument {
  const { playType, conceptSource, formationSource, ...rest } = play;
  const type = book.playbook.playTypes.find(({ id }) => id === playType?.id);
  const concept = book.concepts.find(
    ({ id }) => id === conceptSource?.conceptId,
  );
  const set = [...book.formations, ...stockFormations].find(
    ({ id }) => id === formationSource?.formationId,
  );
  const holds = (slotId: string) => set?.slots.some(({ id }) => id === slotId);

  return {
    ...rest,
    ...(playType && type?.unit === play.unit ? { playType } : {}),
    ...(conceptSource && concept?.unit === play.unit
      ? {
          conceptSource: {
            ...conceptSource,
            revision: Math.min(conceptSource.revision, concept.revision),
          },
        }
      : {}),
    ...(formationSource &&
    set &&
    (play.unit === "defense" || set.unit === "offense") &&
    formationSource.slotBindings.every(({ slotId }) => holds(slotId))
      ? {
          formationSource: {
            ...formationSource,
            revision: Math.min(formationSource.revision, set.revision),
          },
        }
      : {}),
  };
}
