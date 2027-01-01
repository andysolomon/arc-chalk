import type { ReactNode } from "react";

import type { PhonePlaysParts } from "../chrome";
import { PickerSheet } from "../playbooks/picker-sheet";
import { SidebarPlays, SidebarTop } from "../next-sidebar";

/**
 * An iPhone's first screen (ADR 0096): every Play, the newest edit first,
 * the way T3 Code opens on its threads. A tap opens a Play over the whole
 * glass, and the Play's bar leads back here. Playbooks, Game Plans and
 * Settings are here too, since they belong to no one Play.
 */
export function PhonePlays({
  parts,
  conflicts,
}: {
  parts: PhonePlaysParts;
  /** The way into the Conflict Inbox, while there is a conflict. */
  conflicts: ReactNode;
}) {
  const { actions } = parts;
  return (
    <main aria-label="Plays" className="next-sidebar next-phone-plays">
      <SidebarTop
        end={
          // The two other pages end the title's line (ADR 0097), so the
          // list starts a row higher.
          <>
            <button
              className="next-phone-nav"
              onClick={actions.playbooks}
              type="button"
            >
              Playbooks
            </button>
            <button
              className="next-phone-nav"
              onClick={actions.gamePlans}
              type="button"
            >
              Game Plans
            </button>
            {conflicts}
          </>
        }
        parts={parts}
      />
      {parts.notices}
      <PickerSheet value>
        <SidebarPlays parts={parts} />
      </PickerSheet>
      {parts.toast}
      <div className="next-sidebar-foot next-sidebar-foot-words">
        <button
          onClick={() => parts.settings()}
          title="Settings — field, playbook, appearance, account"
          type="button"
        >
          Settings
        </button>
        <span aria-hidden="true">·</span>
        <button onClick={actions.shortcuts} type="button">
          Shortcuts
        </button>
        <span aria-hidden="true">·</span>
        <button onClick={actions.demo} type="button">
          Demo
        </button>
      </div>
    </main>
  );
}
