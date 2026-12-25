import { useState, type ReactNode } from "react";
import {
  Button,
  Dialog,
  DialogTrigger,
  Disclosure,
  DisclosurePanel,
  FileTrigger,
  Heading,
  Input,
  Label,
  Menu,
  MenuSection,
  Modal,
  ModalOverlay,
  Popover,
  TextField,
} from "react-aria-components";

import type { ChalkRuntime } from "../../app/editor-runtime";
import {
  useAttachImage,
  useFilmReferences,
} from "../../components/use-play-assets";
import { useShareLink, type PanelState } from "../../components/use-share-link";
import type { TabBarParts } from "../chrome";
import { Icon } from "../kit/icons";
import { KeepKeys, MenuHead, MenuRow } from "./menu-parts";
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

/** What an attach or an add said, under its form. */
function AssetStatus({ state }: { state: PanelState }) {
  if (state.phase !== "done" && state.phase !== "error") return null;
  return (
    <p className="nm-share-status" data-phase={state.phase} role="status">
      {state.message}
    </p>
  );
}

const IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  ".heic",
  ".heif",
];

/**
 * A section of the panel that opens from its heading, so the Share Link
 * and the actions stay in reach until the Coach wants it.
 */
function ShareFold({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <Disclosure className="nm-share-fold">
      {({ isExpanded }) => (
        <>
          <Heading className="nm-share-fold-head" level={3}>
            <Button className="nm-share-fold-trigger" slot="trigger">
              <span>{title}</span>
              <Icon name={isExpanded ? "minus" : "plus"} />
            </Button>
          </Heading>
          <DisclosurePanel className="nm-share-fold-body">
            {children}
          </DisclosurePanel>
        </>
      )}
    </Disclosure>
  );
}

/**
 * An image attached to the open Play, with a caption. The Share Link
 * publishes it with the Play, and the page it opens shows it.
 */
function AttachImageSection({ runtime }: { runtime: ChalkRuntime }) {
  const { attachments, state, attach, remove } = useAttachImage(runtime);
  const [caption, setCaption] = useState("");
  return (
    <ShareFold title="Attach image">
      <p className="nm-share-words">
        JPEG, PNG, WebP or HEIC. Chalk strips the camera details on this device
        before it stores the image.
      </p>
      <TextField
        aria-label="Image caption"
        className="nm-share-field"
        maxLength={120}
        onChange={setCaption}
        value={caption}
      >
        <span aria-hidden="true" className="nm-share-label">
          Caption
        </span>
        <Input className="nm-input" />
      </TextField>
      {attachments.length > 0 ? (
        <ul aria-label="Attached images" className="nm-asset-list">
          {attachments.map((attachment) => (
            <li className="nm-asset" key={attachment.id}>
              <span className="nm-asset-name">
                {attachment.caption ?? "Attached image"}
              </span>
              <Button
                aria-label={`Remove ${attachment.caption ?? "Attached image"}`}
                className="nm-share-revoke"
                onPress={() => remove(attachment.id)}
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="nm-share-row nm-share-end">
        <FileTrigger
          acceptedFileTypes={IMAGE_TYPES}
          onSelect={(files) => {
            const file = files?.[0];
            if (!file) return;
            void attach(file, caption).then((done) => {
              if (done) setCaption("");
            });
          }}
        >
          <Button
            className="next-button"
            isDisabled={state.phase === "working"}
          >
            Choose image…
          </Button>
        </FileTrigger>
      </div>
      <AssetStatus state={state} />
    </ShareFold>
  );
}

/**
 * A link to film of the Play that Chalk does not host. The Share Link's
 * page opens it in a tab of its own.
 */
function FilmReferenceSection({ runtime }: { runtime: ChalkRuntime }) {
  const { filmReferences, state, add, remove } = useFilmReferences(runtime);
  const [url, setUrl] = useState("");
  const [label, setLabel] = useState("");
  return (
    <ShareFold title="Film Reference">
      <p className="nm-share-words">
        An https link to film. Chalk does not host, proxy or cache it.
      </p>
      <TextField
        aria-label="Film Reference address"
        className="nm-share-field"
        onChange={setUrl}
        type="url"
        value={url}
      >
        <span aria-hidden="true" className="nm-share-label">
          Address
        </span>
        <Input className="nm-input" placeholder="https://" />
      </TextField>
      <TextField
        aria-label="Film Reference label"
        className="nm-share-field"
        maxLength={80}
        onChange={setLabel}
        value={label}
      >
        <span aria-hidden="true" className="nm-share-label">
          Label
        </span>
        <Input className="nm-input" />
      </TextField>
      {filmReferences.length > 0 ? (
        <ul aria-label="Film References" className="nm-asset-list">
          {filmReferences.map((film) => (
            <li className="nm-asset" key={film.id}>
              <a
                className="nm-asset-name"
                href={film.url}
                referrerPolicy="no-referrer"
                rel="noopener noreferrer nofollow"
                target="_blank"
              >
                {film.label ?? film.url}
              </a>
              <Button
                aria-label={`Remove ${film.label ?? film.url}`}
                className="nm-share-revoke"
                onPress={() => remove(film.id)}
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="nm-share-row nm-share-end">
        <Button
          className="next-button"
          isDisabled={url.length === 0 || state.phase === "working"}
          onPress={() =>
            void add(url, label).then((done) => {
              if (!done) return;
              setUrl("");
              setLabel("");
            })
          }
        >
          Add Film Reference
        </Button>
      </div>
      <AssetStatus state={state} />
    </ShareFold>
  );
}

/** What the Share panel and the iPhone's Share sheet both hold. */
function ShareBody({
  link,
  parts,
  phone = false,
  runtime,
  then,
}: {
  link: ReturnType<typeof useShareLink>;
  parts: TabBarParts;
  phone?: boolean;
  runtime: ChalkRuntime;
  then: (action: (() => void) | undefined) => () => void;
}) {
  const { actions } = parts;
  return (
    <>
      <ShareLinkSection
        link={link}
        onAccount={actions.account ? then(actions.account) : undefined}
      />
      <hr className="nm-share-rule" />
      <div className="nm-share-folds">
        <AttachImageSection runtime={runtime} />
        <FilmReferenceSection runtime={runtime} />
      </div>
      <hr className="nm-share-rule" />
      <ShareActions
        actions={actions}
        phone={phone}
        recent={parts.recentOutputs ?? []}
        then={then}
      />
    </>
  );
}

/** Present, Print and the exports, then the outputs printed lately. */
function ShareActions({
  actions,
  phone = false,
  recent,
  then,
}: {
  actions: TabBarParts["actions"];
  /** On a phone Present and Print live in the More menu, not repeated here. */
  phone?: boolean;
  recent: NonNullable<TabBarParts["recentOutputs"]>;
  then: (action: (() => void) | undefined) => () => void;
}) {
  return (
    <Menu
      aria-label="Present, print and export"
      className="kit-list nm-share-menu"
    >
      {phone ? null : (
        <>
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
        </>
      )}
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
      {recent.length > 0 ? (
        <MenuSection aria-label="Recent">
          <MenuHead>Recent</MenuHead>
          {recent.map((entry) => (
            <MenuRow
              icon="print"
              id={entry.id}
              isDisabled={!actions[entry.id]}
              key={entry.id}
              label={entry.label}
              onAction={then(actions[entry.id])}
            />
          ))}
        </MenuSection>
      ) : null}
    </Menu>
  );
}

/**
 * Share from More on an iPhone (W-000018, board 69): the same Share Link,
 * Present, Print and exports as the panel, in a sheet from the bottom of
 * the screen. "Done" or a tap on the dimmed field puts it away.
 */
export function ShareSheet({
  open,
  onOpenChange,
  parts,
  runtime,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  parts: TabBarParts;
  runtime: ChalkRuntime;
}) {
  const link = useShareLink(runtime);
  return (
    <ModalOverlay
      className="kit-sheet-scrim"
      isDismissable
      isOpen={open}
      onOpenChange={onOpenChange}
    >
      <Modal className="kit-sheet nm-share-sheet">
        <KeepKeys>
          <Dialog aria-label="Share" className="nm-share-body">
            {({ close }) => {
              const then = (action: (() => void) | undefined) => () => {
                close();
                action?.();
              };
              return (
                <>
                  <span aria-hidden="true" className="kit-sheet-grabber" />
                  <div className="kit-sheet-head">
                    <Heading className="kit-sheet-title" level={2} slot="title">
                      Share
                    </Heading>
                    <Button className="kit-sheet-done" onPress={close}>
                      Done
                    </Button>
                  </div>
                  <ShareBody
                    link={link}
                    parts={parts}
                    phone
                    runtime={runtime}
                    then={then}
                  />
                </>
              );
            }}
          </Dialog>
        </KeepKeys>
      </Modal>
    </ModalOverlay>
  );
}

/**
 * Share opens one panel (board 25, #279): the Share Link first, because
 * making it is what Share is for, then an image and a Film Reference to
 * attach to the Play (W-000030), then Present, Print and the exports, and
 * the outputs printed lately.
 */
export function ShareButton({
  parts,
  runtime,
}: {
  parts: TabBarParts;
  runtime: ChalkRuntime;
}) {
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
                <ShareBody
                  link={link}
                  parts={parts}
                  runtime={runtime}
                  then={then}
                />
              );
            }}
          </Dialog>
        </KeepKeys>
      </Popover>
    </DialogTrigger>
  );
}
