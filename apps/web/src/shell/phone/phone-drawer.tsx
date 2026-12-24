import { useAtom } from "@effect/atom-react";
import { Atom } from "effect/reactivity";

import type { PhoneDrawerParts } from "../chrome";
import { SegmentedControl } from "../kit/controls";
import { MenuIcon } from "../menus/menu-icons";
import { SidebarPlays, SidebarTop } from "../next-sidebar";
import { LayerToggles, SettingGroup } from "../play-settings";
import {
  appearanceRow,
  fieldProfileRow,
  useSettingRows,
} from "../setting-rows";

type DrawerPage = "Plays" | "Play details";

/** The drawer opens again on the page it was closed on. */
const drawerPageAtom = Atom.keepAlive(Atom.make<DrawerPage>("Plays"));

/**
 * The drawer an iPhone's menu opens (ADR 0095): the way to Playbooks and Game
 * Plans, then two pages. "Plays" is the list a wider screen has in its
 * sidebar, and "Play details" is what that screen has on its card: the open
 * Play's type and versions, what is on the field and what the field shows.
 */
export function PhoneDrawer({ parts }: { parts: PhoneDrawerParts }) {
  const { sidebar } = parts;
  const { actions } = sidebar;
  const [page, setPage] = useAtom(drawerPageAtom);
  const row = useSettingRows(parts);
  const go = (action: (() => void) | undefined) => () => {
    sidebar.fold();
    action?.();
  };

  return (
    <nav aria-label="Sidebar" className="next-sidebar" data-drawer="true">
      <SidebarTop parts={sidebar} />
      <div className="next-phone-places">
        <button
          className="next-phone-nav"
          onClick={go(actions.playbooks)}
          type="button"
        >
          <MenuIcon name="book" />
          Playbooks
        </button>
        <button
          className="next-phone-nav"
          onClick={go(actions.gamePlans)}
          type="button"
        >
          <MenuIcon name="present" />
          Game Plans
        </button>
      </div>
      <div className="next-sidebar-switch">
        <SegmentedControl
          label="Sidebar page"
          onChange={(next) => {
            parts.onOpen(null);
            setPage(next === "Play details" ? "Play details" : "Plays");
          }}
          options={["Plays", "Play details"]}
          value={page}
        />
      </div>
      {page === "Plays" ? (
        <SidebarPlays parts={sidebar} />
      ) : (
        <div className="next-sidebar-body">
          {/* No board draws a Play type row. Today's header pill has nowhere
              to go in the bar, so it heads the page as a row of its own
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
      )}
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
    </nav>
  );
}
