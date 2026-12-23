import type { PlayDetailsParts } from "./chrome";
import { ChromeIcon } from "./chrome-icons";
import { LayerToggles, SettingGroup } from "./play-settings";
import { appearanceRow, fieldProfileRow, useSettingRows } from "./setting-rows";

/**
 * The open Play's settings on a card over the field's top right corner (ADR
 * 0092): its type and versions, what is on the field and what the field
 * shows. Each row opens its control at the card's left, over the field.
 */
export function PlayDetails({ parts }: { parts: PlayDetailsParts }) {
  const row = useSettingRows(parts);
  const shown = parts.layers.filter(({ on }) => on);
  return (
    <aside aria-label="Play details" className="next-details">
      <div className="next-details-top">
        <h2 className="next-details-title">Play details</h2>
        <button
          aria-label="Hide Play details"
          className="next-details-close"
          onClick={parts.close}
          title="Hide Play details — ⌥4"
          type="button"
        >
          <ChromeIcon name="close" />
        </button>
      </div>
      {row(parts.playType)}
      {row(parts.library)}
      <span aria-hidden="true" className="next-details-rule" />
      {parts.onField.map(row)}
      <span aria-hidden="true" className="next-details-rule" />
      {row({
        id: "show-on-field",
        icon: "layers",
        label: "Show on field",
        value:
          shown.length === parts.layers.length
            ? "All"
            : shown.length === 0
              ? "None"
              : `${shown.length} of ${parts.layers.length}`,
        detail: (
          <div className="next-details-field">
            <section aria-label="Show on field">
              <LayerToggles parts={parts} />
            </section>
            <SettingGroup title="Field profile">
              {row(fieldProfileRow(parts))}
            </SettingGroup>
            {row(appearanceRow(parts))}
          </div>
        ),
      })}
    </aside>
  );
}
