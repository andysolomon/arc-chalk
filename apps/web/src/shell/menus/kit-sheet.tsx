import type { ComponentProps, ReactNode } from "react";
import {
  Button,
  Dialog,
  Heading,
  Modal,
  ModalOverlay,
} from "react-aria-components";

import { KeepKeys } from "./menu-parts";

/**
 * A sheet from the bottom of a phone's screen (W-000018, board 69): its name
 * and "Done" at the top, then what it holds. "Done" or a tap on the dimmed
 * field puts it away.
 */
export function KitSheet({
  children,
  className,
  label,
  shortcuts = false,
  ...opened
}: Pick<ComponentProps<typeof ModalOverlay>, "isOpen" | "onOpenChange"> & {
  readonly children: (close: () => void) => ReactNode;
  readonly className: string;
  readonly label: string;
  /** Lets a key held with ⌘ or Ctrl reach the editor. */
  readonly shortcuts?: boolean;
}) {
  return (
    <ModalOverlay className="kit-sheet-scrim" isDismissable {...opened}>
      <Modal className={`kit-sheet ${className}`}>
        <KeepKeys shortcuts={shortcuts}>
          <Dialog aria-label={label} className="kit-sheet-body">
            {({ close }) => (
              <>
                <span aria-hidden="true" className="kit-sheet-grabber" />
                <div className="kit-sheet-head">
                  <Heading className="kit-sheet-title" level={2} slot="title">
                    {label}
                  </Heading>
                  <Button className="kit-sheet-done" onPress={close}>
                    Done
                  </Button>
                </div>
                {children(close)}
              </>
            )}
          </Dialog>
        </KeepKeys>
      </Modal>
    </ModalOverlay>
  );
}
