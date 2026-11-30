import type { ReactNode } from "react";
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
 */
export function KeepKeys({ children }: { readonly children: ReactNode }) {
  return (
    <div
      className="nm-keep-keys"
      onKeyDown={(event) => event.nativeEvent.stopPropagation()}
      onKeyUp={(event) => event.nativeEvent.stopPropagation()}
    >
      {children}
    </div>
  );
}
