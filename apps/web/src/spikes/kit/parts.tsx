/**
 * The markup that does not depend on the kit: what a menu row and a trigger
 * show, the column each menu sits in, and the inside of the Settings dialog.
 * The behaviour (opening, focus, dismissal) comes from react-aria.tsx.
 */
import { useState, type ReactNode } from "react";

import { SETTINGS_TABS, type MenuRow, type MenuSpec } from "./content";
import { Icon } from "./icons";

export interface KitProps {
  readonly onChoose: (row: MenuRow) => void;
}

export function RowContent({ row }: { readonly row: MenuRow }) {
  return (
    <>
      {row.icon ? <Icon name={row.icon} /> : null}
      <span className="kit-menu-label">{row.label}</span>
      {row.keys ? (
        <kbd aria-hidden="true" className="kit-menu-keys">
          {row.keys}
        </kbd>
      ) : null}
    </>
  );
}

/** What each trigger draws. */
export function TriggerContent({ spec }: { readonly spec: MenuSpec }) {
  switch (spec.id) {
    case "app":
      return <Icon name="menu" />;
    case "new-play":
      return <Icon name="plus" />;
    case "zoom":
      return (
        <>
          <span>100%</span>
          <Icon name="chevronDown" />
        </>
      );
    case "account":
      return <span className="kit-avatar">AS</span>;
  }
}

/** One column of board 25: its title, where it lives, and its trigger bar. */
export function MenuColumn({
  spec,
  children,
}: {
  readonly spec: MenuSpec;
  readonly children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={`kit-col-${spec.id}`}
      className="kit-column"
      data-menu-column={spec.id}
    >
      <div>
        <h2 id={`kit-col-${spec.id}`}>{spec.title}</h2>
        <p className="kit-where">{spec.where}</p>
      </div>
      <div className="kit-bar">
        {spec.id === "new-play" ? (
          <span className="kit-quiet">4-3 Cover 3 Sky</span>
        ) : null}
        {spec.id === "account" ? <span>Synced</span> : null}
        {children}
        {spec.id === "app" ? <span>Playbooks</span> : null}
      </div>
    </section>
  );
}

/**
 * The inside of board 09's Settings dialog. The kit supplies the title, which
 * names the dialog "Settings", and the close button.
 */
export function SettingsContent({
  title,
  close,
}: {
  readonly title: (text: string) => ReactNode;
  readonly close: ReactNode;
}) {
  const [active, setActive] = useState("Appearance");
  const [theme, setTheme] = useState("Dark");
  const [ground, setGround] = useState("Match theme");
  return (
    <>
      <nav aria-label="Settings sections" className="kit-settings-nav">
        {title("Settings")}
        {SETTINGS_TABS.map((tab) => (
          <button
            aria-current={tab.name === active ? "true" : undefined}
            className="kit-settings-tab"
            key={tab.name}
            onClick={() => setActive(tab.name)}
            type="button"
          >
            <Icon name={tab.icon} />
            <span>{tab.name}</span>
            <span className="kit-value">
              {tab.name === "Appearance" ? theme : tab.value}
            </span>
          </button>
        ))}
      </nav>
      <div className="kit-settings-main">
        <div className="kit-settings-head">
          <div>
            <h3>{active}</h3>
            <p>Saved to this device</p>
          </div>
          {close}
        </div>
        <div className="kit-settings-body">
          {active === "Appearance" ? (
            <>
              <fieldset>
                <legend>Chrome theme</legend>
                <div className="kit-segmented">
                  {["System", "Light", "Dark"].map((name) => (
                    <label key={name}>
                      <input
                        checked={theme === name}
                        name="kit-theme"
                        onChange={() => setTheme(name)}
                        type="radio"
                        value={name}
                      />
                      {name}
                    </label>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend>Field ground in Dark mode</legend>
                <div className="kit-cards">
                  {[
                    [
                      "Match theme",
                      "A dark field on screen. Prints stay on paper.",
                    ],
                    ["Paper", "A white field inside the dark chrome."],
                  ].map(([name, text]) => (
                    <label key={name}>
                      <input
                        checked={ground === name}
                        name="kit-ground"
                        onChange={() => setGround(name ?? "")}
                        type="radio"
                        value={name}
                      />
                      <span
                        aria-hidden="true"
                        className={
                          name === "Paper"
                            ? "kit-ground is-paper"
                            : "kit-ground"
                        }
                      />
                      <strong>{name}</strong>
                      <small>{text}</small>
                    </label>
                  ))}
                </div>
              </fieldset>
            </>
          ) : (
            <p className="kit-where">
              The spike draws only Appearance. {active} keeps its own page in
              today&apos;s Settings.
            </p>
          )}
        </div>
      </div>
    </>
  );
}
