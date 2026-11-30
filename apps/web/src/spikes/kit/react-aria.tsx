/** Board 25's menus and board 09's Settings dialog in React Aria Components. */
import { Fragment, useState } from "react";
import {
  Button,
  Dialog,
  Header,
  Heading,
  Menu,
  MenuItem,
  MenuSection,
  MenuTrigger,
  Modal,
  ModalOverlay,
  Popover,
  Separator,
} from "react-aria-components";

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
    <MenuTrigger>
      <Button aria-label={spec.label} className={triggerClass(spec)}>
        <TriggerContent spec={spec} />
      </Button>
      <Popover offset={12} placement={`bottom ${spec.align}`}>
        <Menu aria-label={spec.title} className="kit-menu">
          {spec.sections.map((section, index) => (
            <Fragment key={section.id}>
              {index > 0 ? <Separator className="kit-menu-sep" /> : null}
              <MenuSection className="kit-menu-section">
                {section.head ? (
                  <Header className="kit-menu-head">{section.head}</Header>
                ) : null}
                {section.rows.map((row) => (
                  <MenuItem
                    className={rowClass(row)}
                    id={row.id}
                    key={row.id}
                    onAction={() => onAction(row)}
                    textValue={row.label}
                  >
                    <RowContent row={row} />
                  </MenuItem>
                ))}
              </MenuSection>
            </Fragment>
          ))}
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}

export default function ReactAriaKit({ onChoose }: KitProps) {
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
      <ModalOverlay
        className="kit-scrim"
        isDismissable
        isOpen={settingsOpen}
        onOpenChange={setSettingsOpen}
      >
        <Modal>
          <Dialog className="kit-dialog">
            <SettingsContent
              close={
                <Button aria-label="Close" className="kit-close" slot="close">
                  <Icon name="close" />
                </Button>
              }
              title={(text) => (
                <Heading className="kit-settings-title" level={2} slot="title">
                  {text}
                </Heading>
              )}
            />
          </Dialog>
        </Modal>
      </ModalOverlay>
    </>
  );
}
