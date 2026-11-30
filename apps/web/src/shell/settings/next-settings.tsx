import { useAtomValue } from "@effect/atom-react";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import {
  Button,
  Dialog,
  Heading,
  Label,
  Modal,
  ModalOverlay,
  Radio,
  RadioGroup,
  Tab,
  TabList,
  TabPanel,
  Tabs,
} from "react-aria-components";

import { PRODUCT_NAME } from "@chalk/domain";
import { pageKindCatalog } from "@chalk/render";

import {
  currentSeason,
  seasonEnds,
  type FieldPreference,
  type ThemePreference,
} from "../../app/theme";
import {
  SettingsTabBody,
  type SettingsDialogProps,
  type SettingsTab,
} from "../../components/settings-overlay";
import type { EditorAtoms } from "../../state/editor-atoms";
import { SegmentedControl } from "../kit/controls";
import { AccountPage } from "./account-page";
import { Glyph, type GlyphName } from "./glyphs";
import "./next-settings.css";

interface Page {
  readonly id: SettingsTab;
  readonly name: string;
  readonly glyph: GlyphName;
  /** The line under the page's name at its head. */
  readonly sub: string;
}

/** Board 09's order. Each page keeps today's line, except where the board writes its own. */
const PAGES: readonly Page[] = [
  {
    id: "field",
    name: "Field",
    glyph: "field",
    sub: "The hash marks this play is drawn on.",
  },
  {
    id: "playbook",
    name: "Playbook",
    glyph: "playbook",
    sub: "Defaults every play in this playbook shares.",
  },
  {
    id: "history",
    name: "History",
    glyph: "history",
    sub: "Named snapshots of this play you can go back to.",
  },
  {
    id: "print",
    name: "Print & export",
    glyph: "print",
    sub: "What's drawn under this play and how big its words are, on screen and on paper.",
  },
  {
    id: "appearance",
    name: "Appearance",
    glyph: "appearance",
    sub: "Saved to this device",
  },
  {
    id: "account",
    name: "Account",
    glyph: "account",
    sub: "Sign-in, sync and backups for your playbooks.",
  },
  {
    id: "about",
    name: "About",
    glyph: "about",
    sub: `What ${PRODUCT_NAME} is, and which version this is.`,
  },
];

const THEMES: readonly (readonly [ThemePreference, string])[] = [
  ["system", "System"],
  ["light", "Light"],
  ["dark", "Dark"],
];

const GROUNDS: readonly {
  readonly id: FieldPreference;
  readonly name: string;
  readonly text: string;
}[] = [
  {
    id: "theme",
    name: "Match theme",
    text: "A dark field on screen. Prints stay on paper.",
  },
  { id: "paper", name: "Paper", text: "A white field inside the dark chrome." },
];

/** Under 668 px Settings is a full page, as on board 23. */
const PHONE_QUERY = "(max-width: 667px)";

function usePhone(): boolean {
  return useSyncExternalStore(
    (listener) => {
      const query = window.matchMedia(PHONE_QUERY);
      query.addEventListener("change", listener);
      return () => query.removeEventListener("change", listener);
    },
    () => window.matchMedia(PHONE_QUERY).matches,
  );
}

function pageOf(id: SettingsTab): Page {
  return PAGES.find((page) => page.id === id) ?? PAGES[0]!;
}

/** Appearance: the chrome's theme and the field's ground, the one home of each. */
function AppearancePage({
  theme,
  onTheme,
  field,
  onField,
}: Pick<SettingsDialogProps, "theme" | "onTheme" | "field" | "onField">) {
  const themeName = THEMES.find(([id]) => id === theme)?.[1] ?? "System";
  return (
    <>
      {currentSeason() === "thanksgiving" ? (
        <p className="ns-muted">
          Happy Thanksgiving. Autumn colors are on in light and dark through{" "}
          {seasonEnds(new Date()).toLocaleDateString(undefined, {
            day: "numeric",
            month: "long",
            weekday: "long",
          })}
          .
        </p>
      ) : null}
      <section aria-label="Chrome theme" className="ns-section">
        <h3 className="ns-section-title">Chrome theme</h3>
        <SegmentedControl
          label="Chrome theme"
          onChange={(name) => {
            const picked = THEMES.find(([, label]) => label === name);
            if (picked) onTheme(picked[0]);
          }}
          options={THEMES.map(([, name]) => name)}
          value={themeName}
        />
      </section>
      <RadioGroup
        className="ns-section"
        onChange={(value) => {
          const picked = GROUNDS.find(({ id }) => id === value);
          if (picked) onField(picked.id);
        }}
        value={field}
      >
        <Label className="ns-section-title">Field ground in Dark mode</Label>
        <div className="ns-grounds">
          {GROUNDS.map((ground) => (
            <Radio
              aria-label={ground.name}
              className="ns-ground"
              key={ground.id}
              value={ground.id}
            >
              {({ isSelected }) => (
                <>
                  <span
                    aria-hidden="true"
                    className="ns-ground-swatch"
                    data-ground={ground.id}
                  />
                  <span className="ns-ground-text">
                    <span className="ns-ground-name">{ground.name}</span>
                    <span className="ns-ground-hint">{ground.text}</span>
                  </span>
                  {isSelected ? (
                    <span aria-hidden="true" className="ns-ground-check">
                      <Glyph name="check" />
                    </span>
                  ) : null}
                </>
              )}
            </Radio>
          ))}
        </div>
      </RadioGroup>
    </>
  );
}

function PageBody({
  page,
  phone,
  settings,
}: {
  readonly page: SettingsTab;
  readonly phone: boolean;
  readonly settings: SettingsDialogProps;
}): ReactNode {
  if (page === "appearance") return <AppearancePage {...settings} />;
  if (page === "account") {
    return (
      <AccountPage
        backup={settings.backup}
        cloud={settings.cloud}
        phone={phone}
      />
    );
  }
  return <SettingsTabBody {...settings} tab={page} />;
}

/** What the Account row says at its right in the list of pages. */
function accountAside(cloud: SettingsDialogProps["cloud"]): string {
  if (cloud.identity.getSession().status !== "signed_in") return "Local";
  const status = cloud.snapshot.status;
  return status.charAt(0).toUpperCase() + status.slice(1).replace("-", " ");
}

/** What each page's row says at its right: board 09's "College", "Dark", "Synced". */
function useAsides(
  settings: SettingsDialogProps,
  atoms: EditorAtoms,
): Partial<Record<SettingsTab, string>> {
  const document = useAtomValue(atoms.document);
  const snapshots = settings.versions.length;
  return {
    field: document?.fieldProfile.name,
    history:
      snapshots === 0
        ? undefined
        : `${snapshots} ${snapshots === 1 ? "snapshot" : "snapshots"}`,
    print: pageKindCatalog.find(({ id }) => id === settings.pageKind)?.name,
    appearance: THEMES.find(([id]) => id === settings.theme)?.[1],
    account: accountAside(settings.cloud),
    about: settings.version ? `v${settings.version}` : undefined,
  };
}

function CloseTile({ onPress }: { readonly onPress: () => void }) {
  return (
    <Button aria-label="Close" className="kit-tile" onPress={onPress}>
      <Glyph name="close" />
    </Button>
  );
}

function PageHead({
  page,
  end,
}: {
  readonly page: Page;
  readonly end: ReactNode;
}) {
  return (
    <div className="ns-head">
      <div className="ns-title">
        <Heading className="ns-title-name" level={2}>
          {page.name}
        </Heading>
        <p className="ns-title-sub">{page.sub}</p>
      </div>
      {end}
    </div>
  );
}

/** Board 09: a 760 × 490 dialog, the pages down its left. */
function DesktopSettings({
  settings,
  asides,
}: {
  readonly settings: SettingsDialogProps;
  readonly asides: Partial<Record<SettingsTab, string>>;
}) {
  return (
    <Tabs
      className="ns-dialog-tabs"
      onSelectionChange={(key) => {
        const page = PAGES.find(({ id }) => id === key);
        if (page) settings.onTab(page.id);
      }}
      orientation="vertical"
      selectedKey={settings.tab}
    >
      <div className="ns-side">
        <span className="ns-side-title">Settings</span>
        <TabList aria-label="Settings pages" className="ns-pages">
          {PAGES.map((page) => (
            <Tab
              aria-label={page.name}
              className="ns-page"
              id={page.id}
              key={page.id}
            >
              <Glyph name={page.glyph} />
              <span className="ns-page-name">{page.name}</span>
              {asides[page.id] ? (
                <span className="ns-page-aside">{asides[page.id]}</span>
              ) : null}
            </Tab>
          ))}
        </TabList>
      </div>
      {PAGES.map((page) => (
        <TabPanel className="ns-main" id={page.id} key={page.id}>
          <PageHead
            end={<CloseTile onPress={settings.onClose} />}
            page={page}
          />
          <div className="ns-body">
            <PageBody page={page.id} phone={false} settings={settings} />
          </div>
        </TabPanel>
      ))}
    </Tabs>
  );
}

/**
 * Board 23: the dialog as a full page. Appearance opens first with the
 * other pages listed under it; Account opens on its own when it was asked
 * for, as from the avatar.
 */
function PhoneSettings({
  settings,
  asides,
}: {
  readonly settings: SettingsDialogProps;
  readonly asides: Partial<Record<SettingsTab, string>>;
}) {
  const [shown, setShown] = useState<SettingsTab | "home">(() =>
    settings.tab === "account" ? "account" : "home",
  );
  const page = pageOf(shown === "home" ? "appearance" : shown);
  const done = (
    <Button className="ns-done" onPress={settings.onClose}>
      Done
    </Button>
  );
  return (
    <div className="ns-phone">
      <div className="ns-phone-bar">
        <Button
          aria-label={shown === "home" ? "Close" : "Back"}
          className="kit-tile"
          onPress={() =>
            shown === "home" ? settings.onClose() : setShown("home")
          }
        >
          <Glyph name="back" />
        </Button>
        <PageHead end={done} page={page} />
      </div>
      <div className="ns-body ns-phone-body">
        <PageBody page={page.id} phone settings={settings} />
        {shown === "home" ? (
          <nav aria-label="More settings" className="ns-more">
            <span className="ns-more-title">More settings</span>
            {PAGES.filter(({ id }) => id !== "appearance").map((entry) => (
              <Button
                aria-label={entry.name}
                className="ns-more-row"
                key={entry.id}
                onPress={() => {
                  settings.onTab(entry.id);
                  setShown(entry.id);
                }}
              >
                <Glyph name={entry.glyph} />
                <span className="ns-page-name">{entry.name}</span>
                {asides[entry.id] ? (
                  <span className="ns-page-aside">{asides[entry.id]}</span>
                ) : null}
                <Glyph className="ns-chevron" name="chevronRight" />
              </Button>
            ))}
          </nav>
        ) : null}
      </div>
    </div>
  );
}

/**
 * The new shell's Settings (#280, W-000023): a dialog over the editor on a
 * desktop or an iPad (board 09), a full page on a phone (board 23). Theme
 * and field ground are set under Appearance; sign-in is the Account page
 * (boards 41 to 43). The other pages hold today's settings until each one
 * is redrawn.
 */
export function NextSettings({
  atoms,
  ...settings
}: SettingsDialogProps & { readonly atoms: EditorAtoms }) {
  const phone = usePhone();
  const asides = useAsides(settings, atoms);
  return (
    <ModalOverlay
      className="ns-scrim"
      data-layout={phone ? "phone" : "dialog"}
      isDismissable={!phone}
      isOpen
      onOpenChange={(open) => {
        if (!open) settings.onClose();
      }}
    >
      <Modal className="ns-modal">
        <Dialog
          aria-label="Settings"
          className="ns-dialog"
          data-density={phone ? "touch" : undefined}
        >
          {phone ? (
            <PhoneSettings asides={asides} settings={settings} />
          ) : (
            <DesktopSettings asides={asides} settings={settings} />
          )}
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
