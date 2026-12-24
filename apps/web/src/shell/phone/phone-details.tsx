import type { PlayDetailsParts } from "../chrome";
import { ChromeIcon } from "../chrome-icons";
import { LayerToggles, SettingGroup } from "../play-settings";
import {
  appearanceRow,
  fieldProfileRow,
  useSettingRows,
} from "../setting-rows";

/**
 * The open Play's settings on an iPhone, in a drawer that More opens (ADR
 * 0096): what a wider screen has on its Play details card. That is the
 * Play's type and versions, what is on the field and what the field shows.
 */
export function PhoneDetails({ parts }: { parts: PlayDetailsParts }) {
  const row = useSettingRows(parts);
  return (
    <aside
      aria-label="Play details"
      className="next-sidebar"
      data-drawer="details"
    >
      <div className="next-sidebar-top">
        <h2 className="next-sidebar-title next-phone-details-title">
          Play details
        </h2>
        <button
          aria-label="Close Play details"
          className="kit-tile next-sidebar-fold"
          onClick={parts.close}
          type="button"
        >
          <ChromeIcon name="close" />
        </button>
      </div>
      <div className="next-sidebar-body">
        {/* No board draws a Play type row. Today's header pill has nowhere
            to go in the bar, so it heads the drawer as a row of its own
            (W-000030). */}
        <SettingGroup title="This play">{row(parts.playType)}</SettingGroup>
        <SettingGroup title="Variations">{row(parts.library)}</SettingGroup>
        <SettingGroup title="On the field">
          {parts.onField.map(row)}
        </SettingGroup>
        <SettingGroup title="Show on field">
          <LayerToggles parts={parts} />
        </SettingGroup>
        <SettingGroup title="Field profile">
          {row(fieldProfileRow(parts))}
        </SettingGroup>
        {row(appearanceRow(parts))}
      </div>
    </aside>
  );
}
