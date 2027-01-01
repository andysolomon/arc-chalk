/**
 * Protection adjustments (ADR 0115): who the line counts from, whom two men
 * block and whom nobody does, set in the panel beside the field so the field
 * shows each change. The protection itself is a call, on the row above.
 */
import {
  hasOwnBlocksUnderProtection,
  protectionCallOf,
  protectionThreatsOf,
  type PlayDocument,
  type Player,
  type ProtectionTarget,
} from "@chalk/domain";

import { rosterFor } from "../../components/assignments-roster";
import type { ProtectionAdjustmentsProps } from "../chrome";
import { AddRow } from "../kit/controls";
import { ActionRow } from "./panel-parts";

/** What the roster calls each defender, such as "E · Left end". */
function defenderNames(play: PlayDocument): ReadonlyMap<string, string> {
  return new Map(
    rosterFor({ ...play, unit: "defense" }).rows.map(
      ({ mark, player, role }) => [player.id, `${mark} · ${role}`],
    ),
  );
}

const WELLS: readonly {
  readonly target: ProtectionTarget;
  readonly label: string;
}[] = [
  { target: "mike", label: "Mike" },
  { target: "double", label: "Double team" },
  { target: "free", label: "Leave free" },
];

export function ProtectionAdjustments({
  isExpanded,
  onExpandedChange,
  ...adjustments
}: ProtectionAdjustmentsProps) {
  const { players, protection } = adjustments.document;
  const on = WELLS.flatMap(({ label, target }) => {
    const man = players.find(({ id }) => id === protection?.[target]);
    return man ? [`${label} ${man.label}`.trim()] : [];
  });
  return (
    <div className="next-adjust">
      <AddRow
        isExpanded={isExpanded}
        onExpandedChange={onExpandedChange}
        summary={on.join(" · ") || "Mike · double team"}
        title="Protection adjustments"
      >
        {/* The defense is read only while the row is open. */}
        {isExpanded ? <Adjustments {...adjustments} /> : null}
      </AddRow>
    </div>
  );
}

function Adjustments({
  document,
  onAdjust,
  onReset,
}: Pick<ProtectionAdjustmentsProps, "document" | "onAdjust" | "onReset">) {
  const { box, mike, rushers } = protectionThreatsOf(document);
  const names = defenderNames(document);
  const protection = document.protection;
  const isFullSlide = protectionCallOf(document)?.key.startsWith("slide");
  const menFor: Readonly<Record<ProtectionTarget, readonly Player[]>> = {
    mike: box,
    double: rushers,
    free: [...rushers, ...box],
  };
  const hasAdjustment =
    WELLS.some(({ target }) => protection?.[target] !== undefined) ||
    hasOwnBlocksUnderProtection(document);
  const noneSaid = (target: ProtectionTarget): string =>
    target !== "mike"
      ? "Nobody"
      : mike && protection?.mike === undefined
        ? `Chalk's pick, ${names.get(mike.id)}`
        : "Chalk's pick";

  return (
    <>
      {rushers.length + box.length === 0 ? (
        <p className="next-note">
          Put a defense across from the line to pick the Mike, a double team or
          a man to leave free.
        </p>
      ) : (
        WELLS.map(({ label, target }) => {
          const men = menFor[target];
          const id = protection?.[target];
          // A full slide blocks gaps, so the line counts from nobody.
          const isOff = target === "mike" && isFullSlide;
          return (
            <label className="next-select" key={target}>
              <span className="next-well-prefix">{label}</span>
              <select
                aria-label={label}
                disabled={men.length === 0 || isOff}
                onChange={(event) =>
                  onAdjust(target, event.target.value || undefined)
                }
                value={men.some((man) => man.id === id) ? id : ""}
              >
                <option value="">{noneSaid(target)}</option>
                {men.map((man) => (
                  <option key={man.id} value={man.id}>
                    {names.get(man.id)}
                  </option>
                ))}
              </select>
            </label>
          );
        })
      )}
      {isFullSlide && rushers.length + box.length > 0 ? (
        <p className="next-note">
          A full slide blocks gaps, so it has no Mike.
        </p>
      ) : null}
      <ActionRow
        onPress={onReset}
        {...(hasAdjustment ? {} : { reason: "Nothing to reset" })}
      >
        Reset protection
      </ActionRow>
    </>
  );
}
