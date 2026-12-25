import { useId, type ReactNode } from "react";

import { PRODUCT_NAME } from "@chalk/domain";
import type { EditorVersionSummary } from "@chalk/editor";
import type { IdentityPort, SyncOrchestrator, SyncSnapshot } from "@chalk/sync";
import {
  pageKindCatalog,
  typePresetCatalog,
  type PageKindId,
  type TypePresetId,
} from "@chalk/render";
import {
  currentSeason,
  seasonEnds,
  type FieldPreference,
  type ThemePreference,
} from "../app/theme";
import { agoStamp } from "./ago-stamp";
import { PageKindThumb, SettingsIcon, ThemeThumb } from "./settings-icons";

const themeChoices: readonly {
  readonly id: ThemePreference;
  readonly name: string;
}[] = [
  { id: "system", name: "System" },
  { id: "light", name: "Light" },
  { id: "dark", name: "Dark" },
];

const fieldChoices: readonly {
  readonly id: FieldPreference;
  readonly name: string;
}[] = [
  { id: "theme", name: "Match theme" },
  { id: "paper", name: "Paper" },
];

/**
 * Settings — Field, Print & export, History, Playbook, Appearance, Account
 * and About as the tabs of one dialog (ADR 0058, ADR 0061). A desktop shows
 * them down the left of a modal, split into what belongs to this play and
 * what holds everywhere; a phone shows them as pills across a full-screen
 * page. Each tab opens on a line that says what it changes, then its
 * settings as titled cards.
 */
export type SettingsTab =
  | "field"
  | "playbook"
  | "history"
  | "print"
  | "appearance"
  | "account"
  | "about";

/**
 * One titled block of settings: a name, a line on what it does, then its
 * controls. Every tab is built from these, so they all read the same way.
 */
export function SettingsCard({
  children,
  hint,
  title,
}: {
  children?: ReactNode;
  hint?: ReactNode;
  title: string;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="settings-card">
      <div className="settings-card-head">
        <h3 className="settings-card-title" id={id}>
          {title}
        </h3>
        {hint ? <p className="settings-card-hint">{hint}</p> : null}
      </div>
      {children}
    </section>
  );
}

export interface SettingsOverlayProps {
  /**
   * The Account panel and Backup, both moved here from the More menu (ADR
   * 0058, ADR 0074).
   */
  account?: React.ReactNode;
  /** Under a dark shell: a dark field, or the field kept on paper (ADR 0083). */
  field: FieldPreference;
  fieldProfile?: React.ReactNode;
  onClose: () => void;
  onField: (field: FieldPreference) => void;
  onPageKind: (kind: PageKindId) => void;
  onRestoreVersion: (revisionId: string) => void;
  onTab: (tab: SettingsTab) => void;
  onTheme: (theme: ThemePreference) => void;
  onTypePreset: (preset: TypePresetId) => void;
  pageKind: PageKindId;
  playbookSettings?: React.ReactNode;
  tab: SettingsTab;
  /** Light, dark, or whichever this device is set to. */
  theme: ThemePreference;
  typePreset: TypePresetId;
  /** The build's version, if the build named one. */
  version?: string;
  versions: readonly EditorVersionSummary[];
}

/** The Account page's identity, sync and sign-out. */
export interface SettingsCloud {
  readonly identity: IdentityPort;
  readonly sync: SyncOrchestrator | undefined;
  readonly snapshot: SyncSnapshot;
  readonly onOpenConflicts: () => void;
  readonly onKeepLocalData: () => Promise<void>;
  readonly onRemoveLocalData: () => Promise<void>;
}

/**
 * What the Settings dialog (#280) is handed: the settings, with the Account
 * page's identity, sync and sign-out.
 */
export interface SettingsDialogProps extends Omit<
  SettingsOverlayProps,
  "account"
> {
  readonly cloud: SettingsCloud;
  /** Backup and restore, behind "Back up Playbooks…". */
  readonly backup: ReactNode;
}

/** What one tab of Settings holds, below its head. */
export function SettingsTabBody({
  account,
  field,
  fieldProfile,
  onField,
  onPageKind,
  onRestoreVersion,
  onTheme,
  onTypePreset,
  pageKind,
  playbookSettings,
  tab,
  theme,
  typePreset,
  version,
  versions,
}: Omit<SettingsOverlayProps, "onClose" | "onTab">) {
  const typeId = useId();
  return (
    <>
      {tab === "field" ? fieldProfile : null}
      {tab === "playbook" ? playbookSettings : null}
      {tab === "history" ? (
        versions.length > 0 ? (
          <SettingsCard
            hint="Restoring puts that state back on the field — undo returns you to now."
            title="Snapshots"
          >
            <div className="history-list">
              {versions.map((entry, index) => {
                const label = entry.label ?? "Unnamed snapshot";
                return (
                  <div className="history-row" key={entry.id}>
                    <span className="history-text">
                      <span
                        className={
                          index === 0
                            ? "history-label current"
                            : "history-label"
                        }
                        title={label}
                      >
                        {label}
                      </span>
                      <span className="history-ago">
                        {agoStamp(entry.createdAtMs)}
                      </span>
                    </span>
                    <button
                      onClick={() => onRestoreVersion(entry.id)}
                      title="Put this state back on the field — undo returns to now"
                      type="button"
                    >
                      Restore
                    </button>
                  </div>
                );
              })}
            </div>
          </SettingsCard>
        ) : (
          <div className="settings-empty">
            <span aria-hidden="true" className="settings-empty-icon">
              <SettingsIcon glyph="history" />
            </span>
            <p className="settings-empty-title">No snapshots yet</p>
            <p className="history-empty">
              Take a Snapshot from Snapshots in the app menu, or press ⌘S, when
              you want a state of this play you can come back to. Snapshots are
              kept even after you close the tab.
            </p>
          </div>
        )
      ) : null}
      {tab === "print" ? (
        <>
          <SettingsCard
            hint="What's drawn under the play. The players and their lines never move."
            title="Page"
          >
            <div className="settings-page-kinds">
              {pageKindCatalog.map((kind) => (
                <button
                  aria-pressed={pageKind === kind.id}
                  className={`settings-tile${pageKind === kind.id ? " active" : ""}`}
                  key={kind.id}
                  onClick={() => onPageKind(kind.id)}
                  type="button"
                >
                  <PageKindThumb kind={kind.id} />
                  <span className="settings-tile-name">{kind.name}</span>
                </button>
              ))}
            </div>
          </SettingsCard>
          <SettingsCard
            hint="How big the words on the field are, and which ones show."
            title="Type"
          >
            <div className="settings-options">
              {typePresetCatalog.map((preset) => {
                const on = typePreset === preset.id;
                return (
                  <button
                    aria-describedby={`${typeId}-${preset.id}-hint`}
                    aria-labelledby={`${typeId}-${preset.id}-name`}
                    aria-pressed={on}
                    className={`settings-option${on ? " active" : ""}`}
                    key={preset.id}
                    onClick={() => onTypePreset(preset.id)}
                    type="button"
                  >
                    <span className="settings-option-text">
                      <span
                        className="settings-option-name"
                        id={`${typeId}-${preset.id}-name`}
                      >
                        {preset.name}
                      </span>
                      <span
                        className="settings-option-hint"
                        id={`${typeId}-${preset.id}-hint`}
                      >
                        {preset.hint}
                      </span>
                    </span>
                    <span aria-hidden="true" className="settings-check">
                      {on ? <SettingsIcon glyph="check" /> : null}
                    </span>
                  </button>
                );
              })}
            </div>
          </SettingsCard>
        </>
      ) : null}
      {tab === "appearance" ? (
        <>
          {currentSeason() === "thanksgiving" ? (
            <p className="settings-season">
              Happy Thanksgiving. Autumn colors are on in light and dark through{" "}
              {seasonEnds(new Date()).toLocaleDateString(undefined, {
                day: "numeric",
                month: "long",
                weekday: "long",
              })}
              .
            </p>
          ) : null}
          <SettingsCard
            hint="System follows this device's light or dark setting."
            title="Theme"
          >
            <div aria-label="Theme" className="theme-tiles" role="group">
              {themeChoices.map((choice) => (
                <button
                  aria-pressed={theme === choice.id}
                  className={`settings-tile${theme === choice.id ? " active" : ""}`}
                  key={choice.id}
                  onClick={() => onTheme(choice.id)}
                  type="button"
                >
                  <ThemeThumb theme={choice.id} />
                  <span className="settings-tile-name">
                    <SettingsIcon glyph={choice.id} />
                    {choice.name}
                  </span>
                </button>
              ))}
            </div>
          </SettingsCard>
          <SettingsCard
            hint="In dark, the field goes dark with the app unless you keep it on paper. Print preview and exports always stay on white paper."
            title="Field"
          >
            <div aria-label="Field" className="segments" role="group">
              {fieldChoices.map((choice) => (
                <button
                  aria-pressed={field === choice.id}
                  className={field === choice.id ? "active" : undefined}
                  key={choice.id}
                  onClick={() => onField(choice.id)}
                  type="button"
                >
                  {choice.name}
                </button>
              ))}
            </div>
          </SettingsCard>
        </>
      ) : null}
      {tab === "account" ? account : null}
      {tab === "about" ? (
        <div className="settings-card settings-about">
          <svg
            aria-hidden="true"
            className="settings-about-mark"
            viewBox="0 0 32 32"
          >
            <rect fill="var(--ink)" height="32" rx="8" width="32" />
            <path d="M12 9.5 23 16l-11 6.5z" fill="var(--on-ink)" />
          </svg>
          <div className="settings-about-text">
            <p className="settings-about-name">
              {PRODUCT_NAME}
              <span className="settings-badge">
                {version ? `v${version}` : "Local build"}
              </span>
            </p>
            <p className="settings-card-hint">
              A play-design and playbook editor for one coach. Your playbooks
              are saved on this device; sign in under Account to keep them in
              sync across devices.
            </p>
          </div>
        </div>
      ) : null}
    </>
  );
}
