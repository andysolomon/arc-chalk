/** Board 25's menus and board 09's Settings dialog in Base UI. */
import { Dialog } from "@base-ui/react/dialog";
import { Menu } from "@base-ui/react/menu";
import { Fragment, useState } from "react";

import {
  MENUS,
  rowClass,
  triggerClass,
  type MenuRow,
  type MenuSpec,
} from "./content";
import { Icon } from "./icons";
import {
  MenuColumn,
  RowContent,
  SettingsContent,
  TriggerContent,
  type KitProps,
} from "./parts";

function KitMenu({
  spec,
  onAction,
}: {
  readonly spec: MenuSpec;
  readonly onAction: (row: MenuRow) => void;
}) {
  return (
    <Menu.Root>
      <Menu.Trigger aria-label={spec.label} className={triggerClass(spec)}>
        <TriggerContent spec={spec} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner
          align={spec.align}
          collisionPadding={16}
          sideOffset={12}
        >
          <Menu.Popup aria-label={spec.title} className="kit-menu">
            {spec.sections.map((section, index) => (
              <Fragment key={section.id}>
                {index > 0 ? <Menu.Separator className="kit-menu-sep" /> : null}
                <Menu.Group className="kit-menu-section">
                  {section.head ? (
                    <Menu.GroupLabel className="kit-menu-head">
                      {section.head}
                    </Menu.GroupLabel>
                  ) : null}
                  {section.rows.map((row) => (
                    <Menu.Item
                      className={rowClass(row)}
                      key={row.id}
                      label={row.label}
                      onClick={() => onAction(row)}
                    >
                      <RowContent row={row} />
                    </Menu.Item>
                  ))}
                </Menu.Group>
              </Fragment>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

export default function BaseUiKit({ onChoose }: KitProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const choose = (row: MenuRow) => {
    onChoose(row);
    if (row.id === "settings") setSettingsOpen(true);
  };
  return (
    <>
      <div className="kit-columns">
        {MENUS.map((spec) => (
          <MenuColumn key={spec.id} spec={spec}>
            <KitMenu onAction={choose} spec={spec} />
          </MenuColumn>
        ))}
      </div>
      <Dialog.Root onOpenChange={setSettingsOpen} open={settingsOpen}>
        <Dialog.Portal>
          <Dialog.Backdrop className="kit-scrim" />
          <Dialog.Popup className="kit-dialog is-fixed">
            <SettingsContent
              close={
                <Dialog.Close aria-label="Close" className="kit-close">
                  <Icon name="close" />
                </Dialog.Close>
              }
              title={(text) => (
                <Dialog.Title className="kit-settings-title">
                  {text}
                </Dialog.Title>
              )}
            />
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
