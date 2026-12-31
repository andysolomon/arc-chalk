import type { KeyboardEvent, ReactNode } from "react";
import {
  Header,
  Keyboard,
  MenuItem,
  Separator,
  Text,
  type MenuItemProps,
} from "react-aria-components";

import { MenuIcon, type MenuIconName } from "./menu-icons";

/**
 * One row of board 25's menus: a mark, the words, and the key that does the
 * same thing. The words alone name the row, so a screen reader hears
 * "Settings" and not "Settings⌘,".
 */
export function MenuRow({
  icon,
  label,
  keys,
  tone,
  on,
  ...props
}: Omit<MenuItemProps, "children" | "textValue"> & {
  readonly icon?: MenuIconName;
  readonly label: string;
  readonly keys?: ReactNode;
  readonly tone?: "accent" | "danger";
  /** The row whose setting is on, drawn in the well's fill. */
  readonly on?: boolean;
}) {
  return (
    <MenuItem
      className="nm-row"
      data-on={on ? "true" : undefined}
      data-tone={tone}
      textValue={label}
      {...props}
    >
      {icon ? <MenuIcon name={icon} /> : null}
      <Text className="nm-label" slot="label">
        {label}
      </Text>
      {keys ? <Keyboard className="nm-keys">{keys}</Keyboard> : null}
    </MenuItem>
  );
}

export function MenuHead({ children }: { readonly children: ReactNode }) {
  return <Header className="nm-head">{children}</Header>;
}

export function MenuRule() {
  return <Separator className="nm-rule" />;
}

/**
 * Keys pressed in a menu, the Share panel or the palette are theirs. The
 * editor listens for its shortcuts on the window, so without this a "t"
 * typed into the palette would also pick the Text tool. React still hands
 * each key to the menu's own handlers, Escape included.
 *
 * A panel whose controls change the Play lets the shortcuts with ⌘ or Ctrl
 * through, so ⌘Z takes back a color picked in it.
 */
export function KeepKeys({
  children,
  shortcuts = false,
}: {
  readonly children: ReactNode;
  /** Lets a key held with ⌘ or Ctrl reach the editor. */
  readonly shortcuts?: boolean;
}) {
  const keep = (event: KeyboardEvent) => {
    if (shortcuts && (event.metaKey || event.ctrlKey)) return;
    event.nativeEvent.stopPropagation();
  };
  return (
    <div className="nm-keep-keys" onKeyDown={keep} onKeyUp={keep}>
      {children}
    </div>
  );
}
