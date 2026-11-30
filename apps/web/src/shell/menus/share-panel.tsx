import {
  Button,
  Dialog,
  DialogTrigger,
  Heading,
  Input,
  Label,
  Menu,
  Popover,
  TextField,
} from "react-aria-components";

import type { ChalkRuntime } from "../../app/editor-runtime";
import { useShareLink } from "../../components/use-share-link";
import type { TabBarParts } from "../chrome";
import { KeepKeys, MenuRow } from "./menu-parts";
import "./menus.css";

/**
 * The Share Link, as board 25 draws it: what it publishes, the address once
 * it is made, and Revoke, "Update shared version" and "Copy link".
 */
function ShareLinkSection({
  link,
  onAccount,
}: {
  link: ReturnType<typeof useShareLink>;
  onAccount?: () => void;
}) {
  const working = link.state.phase === "working";
  return (
    <section aria-labelledby="nm-share-title" className="nm-share-link">
      <div className="nm-share-head">
        <Heading className="nm-share-title" id="nm-share-title" level={3}>
          Share Link
        </Heading>
        <p className="nm-share-words">
          Publishes a sanitized snapshot: notes, assignments, and Playbook
          ownership stay private.
        </p>
      </div>
      {!link.available ? (
        <div className="nm-share-row">
          <p className="nm-share-words">Sharing needs an account.</p>
          {onAccount ? (
            <Button className="next-button" onPress={onAccount}>
              Account
            </Button>
          ) : null}
        </div>
      ) : null}
      {link.copiedUrl ? (
        <>
          <TextField
            className="nm-share-field"
            isReadOnly
            value={link.copiedUrl}
          >
            <Label className="nm-share-label">Address</Label>
            <Input aria-label="Share Link address" className="nm-input" />
          </TextField>
          <div className="nm-share-row">
            <Button
              className="nm-share-revoke"
              isDisabled={working}
              onPress={link.revoke}
            >
              Revoke
            </Button>
            <div className="nm-share-buttons">
              <Button
                className="next-button"
                isDisabled={working}
                onPress={link.republish}
              >
                Update shared version
              </Button>
              <Button
                className="next-button next-button-primary"
                onPress={link.copy}
              >
                Copy link
              </Button>
            </div>
          </div>
        </>
      ) : link.available ? (
        <div className="nm-share-row nm-share-end">
          <Button
            className="next-button next-button-primary"
            isDisabled={working}
            onPress={link.publish}
          >
            Create Share Link
          </Button>
        </div>
      ) : null}
      {link.state.phase === "done" || link.state.phase === "error" ? (
        <p
          className="nm-share-status"
          data-phase={link.state.phase}
          role="status"
        >
          {link.state.message}
        </p>
      ) : null}
    </section>
  );
}

/**
 * Share opens one panel (board 25, #279): the Share Link first, because
 * making it is what Share is for, then Present, Print and the exports.
 */
export function ShareButton({
  parts,
  runtime,
}: {
  parts: TabBarParts;
  runtime: ChalkRuntime;
}) {
  const { actions } = parts;
  // Held here, past the panel, so the link made stays shown when Share opens again.
  const link = useShareLink(runtime);
  return (
    <DialogTrigger>
      <Button className="next-share">Share</Button>
      <Popover
        className="kit-popover nm-share-panel"
        offset={4}
        placement="bottom end"
      >
        <KeepKeys>
          <Dialog aria-label="Share" className="nm-share-body">
            {({ close }) => {
              const then = (action: (() => void) | undefined) => () => {
                close();
                action?.();
              };
              return (
                <>
                  <ShareLinkSection
                    link={link}
                    onAccount={
                      actions.account ? then(actions.account) : undefined
                    }
                  />
                  <hr className="nm-share-rule" />
                  <Menu
                    aria-label="Present, print and export"
                    className="kit-list nm-share-menu"
                  >
                    <MenuRow
                      icon="present"
                      isDisabled={!actions.present}
                      label="Present"
                      onAction={then(actions.present)}
                    />
                    <MenuRow
                      icon="print"
                      isDisabled={!actions.output}
                      label="Print…"
                      onAction={then(actions.output)}
                    />
                    <MenuRow
                      icon="download"
                      isDisabled={!actions.exportPng}
                      label="Export PNG"
                      onAction={then(actions.exportPng)}
                    />
                    <MenuRow
                      icon="download"
                      isDisabled={!actions.exportSvg}
                      label="Export SVG"
                      onAction={then(actions.exportSvg)}
                    />
                  </Menu>
                </>
              );
            }}
          </Dialog>
        </KeepKeys>
      </Popover>
    </DialogTrigger>
  );
}
