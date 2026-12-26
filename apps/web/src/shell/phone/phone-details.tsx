import { useRef, type PointerEvent as ReactPointerEvent } from "react";

import type { PlayDetailsParts } from "../chrome";
import { ChromeIcon } from "../chrome-icons";
import { LayerToggles, SettingGroup } from "../play-settings";
import {
  appearanceRow,
  fieldProfileRow,
  useSettingRows,
} from "../setting-rows";
import "./phone.css";

/** A pull this long on the head puts the panel away. */
const PULL_AWAY_PX = 80;

/**
 * The open Play's settings on an iPhone, on a sheet over the dimmed field that
 * More opens (ADR 0096, ADR 0110): what a wider screen has on its Play details
 * card. That is the Play's type and versions, what is on the field and what
 * the field shows. A tap past it or a pull on its head puts it away.
 */
export function PhoneDetails({ parts }: { parts: PlayDetailsParts }) {
  const row = useSettingRows(parts);
  const panel = useRef<HTMLElement>(null);
  const pull = useRef<{ readonly id: number; readonly y: number } | null>(null);

  const onPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    if ((event.target as Element).closest("button")) return;
    pull.current = { id: event.pointerId, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const pulledBy = (event: ReactPointerEvent<HTMLElement>) =>
    pull.current?.id === event.pointerId
      ? Math.max(0, event.clientY - pull.current.y)
      : 0;
  const onPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    if (pull.current?.id !== event.pointerId || !panel.current) return;
    panel.current.style.translate = `0 ${pulledBy(event)}px`;
  };
  const onPointerEnd = (event: ReactPointerEvent<HTMLElement>) => {
    if (pull.current?.id !== event.pointerId) return;
    const away = event.type === "pointerup" && pulledBy(event) > PULL_AWAY_PX;
    pull.current = null;
    if (away) parts.close();
    else if (panel.current) panel.current.style.translate = "";
  };

  return (
    <div className="next-phone-over">
      {/* The panel's own × does the same from a keyboard. */}
      <div
        aria-hidden="true"
        className="next-sheet-scrim"
        onClick={parts.close}
      />
      <aside
        aria-label="Play details"
        className="next-sidebar next-phone-settings"
        ref={panel}
      >
        <div
          className="next-phone-settings-head"
          onPointerCancel={onPointerEnd}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
        >
          <span aria-hidden="true" className="next-sheet-grabber" />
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
        </div>
        <div className="next-sidebar-body">
          {/* No board draws a Play type row. Today's header pill has nowhere
            to go in the bar, so it heads the settings as a row of its own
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
    </div>
  );
}
