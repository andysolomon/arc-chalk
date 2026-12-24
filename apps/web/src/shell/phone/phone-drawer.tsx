import { useAtom } from "@effect/atom-react";
import { Button } from "react-aria-components";
import { Atom } from "effect/reactivity";

import type { PhoneDrawerParts } from "../chrome";
import { ChromeIcon } from "../chrome-icons";
import { SegmentedControl } from "../kit/controls";
import { ChalkMark } from "../next-sidebar";
import { LayerToggles, SettingGroup } from "../play-settings";
import {
  appearanceRow,
  fieldProfileRow,
  useSettingRows,
} from "../setting-rows";
import { PhoneOpenPlays } from "./phone-bar";

type DrawerPage = "Play" | "Field";

/** The drawer opens again on the page it was closed on. */
const drawerPageAtom = Atom.keepAlive(Atom.make<DrawerPage>("Play"));

/**
 * The drawer an iPhone's menu opens (board 16): the open Plays, then "Play"
 * and "Field". "Play" holds what is on the field and the Library; "Field"
 * holds what the field shows, with theme and field ground a link to
 * Settings, under Appearance.
 */
export function PhoneDrawer({ parts }: { parts: PhoneDrawerParts }) {
  const [page, setPage] = useAtom(drawerPageAtom);
  const row = useSettingRows(parts);

  return (
    <nav aria-label="Sidebar" className="next-sidebar" data-drawer="true">
      <div className="next-sidebar-top">
        <ChalkMark />
        <span className="next-sidebar-title">{parts.playbookName}</span>
        <Button
          aria-label="Close the sidebar"
          className="kit-tile next-sidebar-fold"
          onPress={parts.close}
        >
          <ChromeIcon name="close" />
        </Button>
      </div>
      <PhoneOpenPlays onDone={parts.close} parts={parts.openPlays} />
      <div className="next-sidebar-switch">
        <SegmentedControl
          label="Sidebar page"
          onChange={(next) => {
            parts.onOpen(null);
            setPage(next === "Field" ? "Field" : "Play");
          }}
          options={["Play", "Field"]}
          value={page}
        />
      </div>
      <div className="next-sidebar-body">
        {page === "Play" ? (
          <>
            {/* No board draws a Play type row. Today's header pill has
                nowhere to go in the bar, so it heads the Play page as a row
                of its own (W-000030). */}
            <SettingGroup title="This play">{row(parts.playType)}</SettingGroup>
            <SettingGroup title="Variations">{row(parts.library)}</SettingGroup>
            <SettingGroup title="On the field">
              {parts.onField.map(row)}
            </SettingGroup>
          </>
        ) : (
          <>
            <SettingGroup title="Field profile">
              {row(fieldProfileRow(parts))}
            </SettingGroup>
            <SettingGroup title="Show on field">
              <LayerToggles parts={parts} />
            </SettingGroup>
            {row(appearanceRow(parts))}
          </>
        )}
      </div>
      <div className="next-sidebar-foot next-sidebar-foot-words">
        <button
          onClick={() => parts.settings()}
          title="Settings — field, playbook, appearance, account"
          type="button"
        >
          Settings
        </button>
        <span aria-hidden="true">·</span>
        <button onClick={parts.actions.shortcuts} type="button">
          Shortcuts
        </button>
        <span aria-hidden="true">·</span>
        <button onClick={parts.actions.demo} type="button">
          Demo
        </button>
      </div>
    </nav>
  );
}
