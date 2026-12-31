import { useCallback, useRef, type ReactNode } from "react";

import { keepInViewport } from "../components/keep-in-viewport";
import { useDismissOnPressOutside } from "../components/page-press";
import type { PlaySettingsParts, SidebarRowSpec } from "./chrome";
import { SettingRow } from "./play-settings";

/**
 * Draws a row of the open Play's settings. One row's control is open at a
 * time, beside its row, and a press anywhere past the two closes it.
 */
export function useSettingRows({
  open,
  onOpen,
}: Pick<PlaySettingsParts, "open" | "onOpen">): (
  spec: SidebarRowSpec,
) => ReactNode {
  const openControl = useRef<HTMLButtonElement>(null);
  const openPopover = useRef<HTMLDivElement>(null);
  const popover = useCallback((node: HTMLDivElement | null) => {
    openPopover.current = node;
    const release = keepInViewport(node);
    return () => {
      openPopover.current = null;
      release?.();
    };
  }, []);
  useDismissOnPressOutside(open !== null, [openControl, openPopover], () =>
    onOpen(null),
  );
  return (spec) => (
    <SettingRow
      control={openControl}
      key={spec.id}
      onOpen={onOpen}
      open={open === spec.id}
      popover={popover}
      spec={spec}
    />
  );
}

/** The way to the Field Profile, which is set for the whole Playbook. */
export function fieldProfileRow(
  parts: Pick<PlaySettingsParts, "fieldProfile" | "settings">,
): SidebarRowSpec {
  return {
    id: "field-profile",
    icon: "settings",
    label: parts.fieldProfile,
    value: "Settings ›",
    name: `Field profile, ${parts.fieldProfile}`,
    onOpen: () => parts.settings("field"),
  };
}

/** The way to the theme and the field ground, which live in Settings. */
export function appearanceRow(
  parts: Pick<PlaySettingsParts, "settings">,
): SidebarRowSpec {
  return {
    id: "appearance",
    icon: "settings",
    label: "Theme and field ground",
    value: "Settings ›",
    onOpen: () => parts.settings("appearance"),
  };
}
