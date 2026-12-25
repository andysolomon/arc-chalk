import {
  COACH_FRONT,
  defensiveFronts,
  formationFamilies,
  formationMeta,
  type DefensiveCall,
  type Formation,
} from "@chalk/domain";
import { useLayoutEffect, useRef, useState } from "react";

import {
  shortcutRows,
  type ActionMap,
  type MenuEntry,
} from "./editor-command-surface";
import { defenseThumbnail } from "./defense-thumbnail";
import { FORMATION_THUMBNAIL, formationThumbnail } from "./formation-thumbnail";

import { keepInViewport } from "./keep-in-viewport";

function MenuItem({
  actions,
  chevron,
  entry,
  label,
  onDismiss,
  onRun,
}: {
  actions: ActionMap;
  chevron?: boolean;
  entry: MenuEntry;
  label?: string;
  /** Running an item closes the menu, as the original's does. */
  onDismiss?: () => void;
  onRun?: () => void;
}) {
  const action = actions[entry.id];
  const run =
    onRun ??
    (action
      ? () => {
          onDismiss?.();
          action();
        }
      : undefined);

  return (
    <button
      className="menu-item"
      disabled={!run}
      onClick={run}
      title={entry.title}
      type="button"
    >
      <span className="menu-item-name">{label ?? entry.label}</span>
      {chevron ? (
        <span className="menu-chevron" aria-hidden="true">
          ›
        </span>
      ) : null}
      {/* The separator keeps the accessible name from running the label and
          the key together into "Focus modeF". */}
      {entry.shortcut ? (
        <>
          {" "}
          <kbd>{entry.shortcut}</kbd>
        </>
      ) : null}
    </button>
  );
}

export function ShortcutReference({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="overlay shortcuts-overlay"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="shortcuts"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-label="Keyboard shortcuts"
      >
        <div className="shortcuts-head">
          <div className="shortcuts-title">Keyboard shortcuts</div>
          <button
            autoFocus
            className="shortcuts-close"
            onClick={onClose}
            type="button"
          >
            Close
          </button>
        </div>
        <div className="shortcuts-grid">
          {shortcutRows.map(([what, key]) => (
            <div className="shortcut-row" key={what}>
              <span>{what}</span>
              <kbd>{key}</kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * What the Coach can do to the one thing he pointed at, where he pointed. The
 * original opens it on a right-click or a long press over a Player or a route,
 * and every item here is also reachable from the keyboard, which ADR 0016
 * requires of a menu that only a pointer can open.
 */
export function ContextMenu({
  actions,
  at,
  onDismiss,
}: {
  actions: ActionMap;
  at: { readonly x: number; readonly y: number } | undefined;
  onDismiss: () => void;
}) {
  if (!at) return null;
  const entries: readonly MenuEntry[] = [
    { id: "duplicate", label: "Duplicate", shortcut: "⌘D" },
    { id: "mirror", label: "Mirror" },
    { id: "bringForward", label: "Bring forward", shortcut: "⌘]" },
    { id: "sendBackward", label: "Send back", shortcut: "⌘[" },
    { id: "deleteSelection", label: "Delete", shortcut: "⌫" },
  ];

  return (
    <div
      className="context-backdrop"
      onContextMenu={(event) => {
        event.preventDefault();
        onDismiss();
      }}
      onPointerDown={onDismiss}
    >
      <div
        className="menu-panel context-panel"
        key={`${at.x},${at.y}`}
        onContextMenu={(event) => event.stopPropagation()}
        onPointerDown={(event) => event.stopPropagation()}
        ref={keepInViewport}
        role="menu"
        style={{ left: `${at.x}px`, top: `${at.y}px` }}
      >
        {entries.map((entry) => (
          <MenuItem
            actions={actions}
            entry={entry}
            key={entry.label}
            onDismiss={onDismiss}
          />
        ))}
      </div>
    </div>
  );
}

/**
 * One way of narrowing a book: its name, then a chip for each choice. On a
 * phone or an iPad the chips keep to one line that scrolls sideways, and the
 * first chip, "All", stands outside it so a filter is always one tap to clear.
 */
export function BrowserFilter({
  choices,
  label,
  onPick,
  value,
}: {
  choices: readonly {
    readonly value: string;
    readonly name: string;
    readonly title?: string;
  }[];
  label: string;
  onPick: (value: string) => void;
  value: string;
}) {
  const row = useRef<HTMLDivElement>(null);
  // The pick may be off the end of a row that scrolls. The row moves itself,
  // since scrollIntoView would move the boxes around it too.
  useLayoutEffect(() => {
    const scroller = row.current;
    if (!scroller) return;
    const active = scroller.querySelector<HTMLElement>("[aria-pressed='true']");
    scroller.scrollTo({
      left: active
        ? active.offsetLeft - (scroller.clientWidth - active.offsetWidth) / 2
        : 0,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  }, [value]);

  const [all, ...rest] = choices.map((choice) => (
    <button
      aria-pressed={choice.value === value}
      className={`chip${choice.value === value ? " active" : ""}`}
      key={choice.value}
      onClick={() => onPick(choice.value)}
      title={choice.title}
      type="button"
    >
      {choice.name}
    </button>
  ));

  return (
    <div className="browser-filter">
      <span>{label}</span>
      <div aria-label={label} className="browser-chips" role="group">
        {all}
        <div className="chip-row" ref={row}>
          {rest}
        </div>
      </div>
    </div>
  );
}

/**
 * How a Coach narrows a book down to the part of it he reaches for: the whole
 * thing, the ones he starred, or the ones he saved himself. A tab is not a
 * filter chip — it decides which book is open, so it sits above the filters
 * and reads as a segmented control the way the original's does.
 */
function BrowserTabs({
  onPick,
  tabs,
  value,
}: {
  onPick: (value: string) => void;
  tabs: readonly { readonly value: string; readonly name: string }[];
  value: string;
}) {
  return (
    <div className="browser-tabs" role="tablist">
      {tabs.map((tab) => (
        <button
          aria-selected={tab.value === value}
          className={`browser-tab${tab.value === value ? " active" : ""}`}
          key={tab.value}
          onClick={() => onPick(tab.value)}
          role="tab"
          type="button"
        >
          {tab.name}
        </button>
      ))}
    </div>
  );
}

/**
 * The star that keeps a set within reach. It sits inside a card that is
 * itself a button, so it stops the click travelling — starring a set is not
 * picking it, and a Coach who stars one does not want it on the field.
 */
export function FavoriteStar({
  favorite,
  onToggle,
}: {
  favorite: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      aria-label={favorite ? "Remove from favorites" : "Add to favorites"}
      aria-pressed={favorite}
      className={`browser-star${favorite ? " on" : ""}`}
      onClick={(event) => {
        event.stopPropagation();
        onToggle();
      }}
      title={favorite ? "Remove from favorites" : "Add to favorites"}
      type="button"
    >
      <svg aria-hidden="true" viewBox="0 0 16 16">
        <path d="M8 1.9 9.9 5.8 14.2 6.4 11.1 9.4 11.8 13.7 8 11.7 4.2 13.7 4.9 9.4 1.8 6.4 6.1 5.8 Z" />
      </svg>
    </button>
  );
}

/** Favorites first, and otherwise the order the book already had them in. */
const favoritesFirst = <T,>(
  cards: readonly T[],
  isFavorite: (card: T) => boolean,
): readonly T[] =>
  [...cards].sort(
    (left, right) => Number(isFavorite(right)) - Number(isFavorite(left)),
  );

/**
 * The book of sets. Only one can be on the field, so picking one is a
 * decision rather than a list selection: the original applies it and gets out
 * of the way, and so does this.
 */
export function FormationBrowser({
  currentFormationId,
  favoriteIds,
  formations,
  offensivePlayerCount,
  onClose,
  onPick,
  onPreview,
  onRemove,
  onSave,
  onToggleFavorite,
}: {
  currentFormationId?: string;
  favoriteIds: readonly string[];
  formations: readonly Formation[];
  offensivePlayerCount: number;
  onClose: () => void;
  onPick: (formationId: string) => void;
  onPreview: (formationId?: string) => void;
  onRemove: (formationId: string) => void;
  onSave: (name: string) => void;
  onToggleFavorite: (formationId: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [personnel, setPersonnel] = useState("all");
  const [family, setFamily] = useState("all");
  const [tab, setTab] = useState("all");
  const [draftName, setDraftName] = useState("");

  const starred = new Set(favoriteIds);
  const described = formations.map((formation) => {
    const meta = formationMeta(formation.slots, {
      personnelLabel: formation.personnelLabel,
      strength: formation.strength,
    });
    return { formation, ...meta, favorite: starred.has(formation.id) };
  });

  const search = query.trim().toLowerCase();
  const hits = favoritesFirst(
    described.filter(
      (card) =>
        (tab === "all" ||
          (tab === "favorites"
            ? card.favorite
            : card.formation.family === "custom")) &&
        (personnel === "all" || card.personnelLabel === personnel) &&
        (family === "all" || card.formation.family === family) &&
        (!search ||
          `${card.formation.name} ${card.personnelLabel} ${card.strength} ${card.formation.description}`
            .toLowerCase()
            .includes(search)),
    ),
    (card) => card.favorite,
  );

  const canSave = draftName.trim().length > 0 && offensivePlayerCount > 0;
  const saveTitle =
    offensivePlayerCount > 0
      ? "Save the offense on the field as a formation"
      : "Put an offense on the field first";
  const saveHint =
    offensivePlayerCount > 0
      ? `Saves the ${offensivePlayerCount} offensive player${
          offensivePlayerCount === 1 ? "" : "s"
        } on the field — alignment, symbols and labels. Routes are not included.`
      : "Put an offense on the field first, then save it as a formation.";
  const save = () => {
    if (!canSave) return;
    onSave(draftName.trim());
    setDraftName("");
  };

  const personnelLabels = [
    ...new Set(described.map((card) => card.personnelLabel)),
  ].sort();
  const count = (matches: (card: (typeof described)[number]) => boolean) =>
    described.filter(matches).length;

  const groups = formationFamilies
    .map((group) => ({
      ...group,
      cards: hits.filter((card) => card.formation.family === group.key),
    }))
    .filter((group) => group.cards.length > 0);

  return (
    <div
      className="overlay browser-overlay"
      onClick={onClose}
      role="presentation"
    >
      <div
        aria-label="Formations"
        className="browser browser-steady"
        data-tab={tab}
        onClick={(event) => event.stopPropagation()}
        role="dialog"
      >
        <div className="browser-head">
          <div className="browser-title">Formations</div>
          <input
            aria-label="Search formations"
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search — gun, trips, empty, 12…"
            spellCheck={false}
            value={query}
          />
          <BrowserTabs
            onPick={setTab}
            tabs={[
              { value: "all", name: "All" },
              { value: "favorites", name: "Favorites" },
              { value: "custom", name: "Mine" },
            ]}
            value={tab}
          />
          <button
            className="browser-close"
            onClick={onClose}
            title="Close — esc"
            type="button"
          >
            ×
          </button>
        </div>
        <div className="browser-filters">
          <BrowserFilter
            label="Personnel"
            choices={[
              {
                value: "all",
                name: "All",
                title: "Every formation",
              },
              ...personnelLabels.map((label) => {
                const total = count((card) => card.personnelLabel === label);
                return {
                  value: label,
                  name: label,
                  title: `${label} personnel — ${total} formation${total === 1 ? "" : "s"}`,
                };
              }),
            ]}
            onPick={setPersonnel}
            value={personnel}
          />
          <BrowserFilter
            label="Set"
            choices={[
              {
                value: "all",
                name: "All",
                title: `Every set — ${described.length}`,
              },
              ...formationFamilies
                .filter((group) =>
                  described.some((card) => card.formation.family === group.key),
                )
                .map((group) => ({
                  value: group.key,
                  name: group.shortName,
                  title: `${group.name} — ${count((card) => card.formation.family === group.key)}`,
                })),
            ]}
            onPick={setFamily}
            value={family}
          />
        </div>
        <div className="browser-body">
          {groups.map((group) => (
            <div key={group.key}>
              <div className="browser-group-head">
                <span>{group.name}</span>
                <span className="browser-count">{group.cards.length}</span>
              </div>
              <div className="browser-grid">
                {group.cards.map((card) => {
                  const shape = formationThumbnail(card.formation);
                  const onField = card.formation.id === currentFormationId;
                  return (
                    <div
                      className={`browser-card${onField ? " on-field" : ""}`}
                      key={card.formation.id}
                      onClick={() => onPick(card.formation.id)}
                      onPointerEnter={() => onPreview(card.formation.id)}
                      onPointerLeave={() => onPreview(undefined)}
                    >
                      <div className="browser-shape">
                        <svg
                          role="presentation"
                          viewBox={`0 0 ${FORMATION_THUMBNAIL.width} ${FORMATION_THUMBNAIL.height}`}
                        >
                          <line
                            className="shape-scrimmage"
                            strokeWidth={1}
                            x1={4}
                            x2={136}
                            y1={shape.lineOfScrimmage}
                            y2={shape.lineOfScrimmage}
                          />
                          {shape.dots.map((dot, index) => (
                            <circle
                              className={
                                dot.filled ? "shape-man filled" : "shape-man"
                              }
                              cx={dot.x}
                              cy={dot.y}
                              key={index}
                              r={shape.man.radius}
                              strokeWidth={shape.man.ring}
                            />
                          ))}
                        </svg>
                      </div>
                      <div className="browser-name-row">
                        <button
                          className="browser-name"
                          onBlur={() => onPreview(undefined)}
                          onClick={(event) => {
                            event.stopPropagation();
                            onPick(card.formation.id);
                          }}
                          onFocus={() => onPreview(card.formation.id)}
                          type="button"
                        >
                          {card.formation.name}
                        </button>
                        <FavoriteStar
                          favorite={card.favorite}
                          onToggle={() => onToggleFavorite(card.formation.id)}
                        />
                        {card.formation.family === "custom" ? (
                          <button
                            aria-label={`Remove ${card.formation.name}`}
                            className="browser-remove"
                            onClick={(event) => {
                              event.stopPropagation();
                              onRemove(card.formation.id);
                            }}
                            title="Remove this formation"
                            type="button"
                          >
                            ×
                          </button>
                        ) : null}
                      </div>
                      <span className="browser-chip">
                        {card.personnelLabel} · {card.strength.toUpperCase()}
                        {onField ? <em>ON FIELD</em> : null}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
          {groups.length === 0 ? (
            <p className="browser-empty">
              {tab === "favorites"
                ? "No favorites yet — star a formation to keep it here."
                : tab === "custom"
                  ? "Nothing saved yet. Set an offense on the field and save it below."
                  : "Nothing matches that search and personnel."}
            </p>
          ) : null}
        </div>
        <div className="browser-foot save-foot">
          <input
            aria-label="Save the offense on the field as"
            onChange={(event) => setDraftName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              event.preventDefault();
              save();
            }}
            placeholder="Save the offense on the field as…"
            spellCheck={false}
            value={draftName}
          />
          <button
            className="browser-save"
            disabled={!canSave}
            onClick={save}
            title={saveTitle}
            type="button"
          >
            Save
          </button>
          <span>{saveHint}</span>
        </div>
      </div>
    </div>
  );
}

/**
 * The book of calls. A defense is a front and a coverage — that is how it is
 * called, and how it is found — so those are the two ways of narrowing it.
 */
export function DefenseBrowser({
  calls,
  currentCallId,
  defensivePlayerCount,
  favoriteIds,
  onClose,
  onPick,
  onPreview,
  onRemove,
  onSave,
  onToggleAssignments,
  onToggleFavorite,
  withAssignments,
}: {
  calls: readonly DefensiveCall[];
  currentCallId?: string;
  /** How many defenders stand on the field, which is what Save keeps. */
  defensivePlayerCount: number;
  favoriteIds: readonly string[];
  onClose: () => void;
  onPick: (callId: string) => void;
  onPreview: (callId?: string) => void;
  /** Lets a front the Coach saved go. */
  onRemove: (callId: string) => void;
  /** Keeps the defense on the field as a front of his own (issue #166). */
  onSave: (name: string) => void;
  onToggleAssignments: () => void;
  onToggleFavorite: (callId: string) => void;
  withAssignments: boolean;
}) {
  const [query, setQuery] = useState("");
  const [front, setFront] = useState("all");
  const [coverage, setCoverage] = useState("all");
  const [tab, setTab] = useState("all");
  const [draftName, setDraftName] = useState("");

  const canSave = draftName.trim().length > 0 && defensivePlayerCount > 0;
  const saveHint =
    defensivePlayerCount > 0
      ? `Saves the ${defensivePlayerCount} defender${
          defensivePlayerCount === 1 ? "" : "s"
        } on the field — alignment, symbols and letters. Their lines are not included.`
      : "Put a defense on the field first, then save it under Mine.";
  const save = () => {
    if (!canSave) return;
    onSave(draftName.trim());
    setDraftName("");
    setTab("custom");
  };

  const starred = new Set(favoriteIds);
  const search = query.trim().toLowerCase();
  const fronts = [...defensiveFronts, COACH_FRONT];
  const hits = favoritesFirst(
    calls.filter(
      (call) =>
        (tab === "all" ||
          (tab === "favorites"
            ? starred.has(call.formation.id)
            : call.front === COACH_FRONT)) &&
        (front === "all" || call.front === front) &&
        (coverage === "all" || call.coverage === coverage) &&
        (!search ||
          `${call.formation.name} ${call.formation.description} ${call.front} ${call.coverage}`
            .toLowerCase()
            .includes(search)),
    ),
    (call) => starred.has(call.formation.id),
  );

  // A front the Coach saved has no coverage of its own: he draws it.
  const coverages = [
    ...new Set(calls.flatMap(({ coverage }) => (coverage ? [coverage] : []))),
  ].sort();
  // With one front picked the useful heading is the coverage, not the front
  // again; the Coach's own fronts have none, so they stay under Mine.
  const groups = (
    front === "all" || front === COACH_FRONT
      ? fronts.map((key) => ({
          key,
          name: key === COACH_FRONT ? "Mine" : `${key} front`,
          cards: hits.filter((call) => call.front === key),
        }))
      : coverages.map((key) => ({
          key,
          name: key,
          cards: hits.filter((call) => call.coverage === key),
        }))
  ).filter((group) => group.cards.length > 0);

  return (
    <div
      className="overlay browser-overlay"
      onClick={onClose}
      role="presentation"
    >
      <div
        aria-label="Defenses"
        className="browser browser-steady"
        data-tab={tab}
        onClick={(event) => event.stopPropagation()}
        role="dialog"
      >
        <div className="browser-head">
          <div className="browser-title">Defenses</div>
          <input
            aria-label="Search defenses"
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search — cover 3, nickel, blitz…"
            spellCheck={false}
            value={query}
          />
          <BrowserTabs
            onPick={setTab}
            tabs={[
              { value: "all", name: "All" },
              { value: "favorites", name: "Favorites" },
              { value: "custom", name: "Mine" },
            ]}
            value={tab}
          />
          <button
            className="browser-close"
            onClick={onClose}
            title="Close — esc"
            type="button"
          >
            ×
          </button>
        </div>
        <div className="browser-filters">
          <BrowserFilter
            label="Front"
            choices={[
              {
                value: "all",
                name: "All",
                title: `Every front — ${calls.length}`,
              },
              ...fronts
                .filter((key) => calls.some((call) => call.front === key))
                .map((key) => {
                  const total = calls.filter(
                    (call) => call.front === key,
                  ).length;
                  return {
                    value: key,
                    name: key,
                    title: `${key} front — ${total} call${total === 1 ? "" : "s"}`,
                  };
                }),
            ]}
            onPick={setFront}
            value={front}
          />
          <BrowserFilter
            label="Coverage"
            choices={[
              { value: "all", name: "All", title: "Every call" },
              ...coverages.map((key) => {
                const total = calls.filter(
                  (call) => call.coverage === key,
                ).length;
                return {
                  value: key,
                  name: key,
                  title: `${key} — ${total} call${total === 1 ? "" : "s"}`,
                };
              }),
            ]}
            onPick={setCoverage}
            value={coverage}
          />
        </div>
        <div className="browser-body">
          {groups.map((group) => (
            <div key={group.key}>
              <div className="browser-group-head">
                <span>{group.name}</span>
                <span className="browser-count">{group.cards.length}</span>
              </div>
              <div className="browser-grid three">
                {group.cards.map((call) => {
                  const shape = defenseThumbnail(call, withAssignments);
                  const onField = call.formation.id === currentCallId;
                  return (
                    <div
                      className={`browser-card${onField ? " on-field" : ""}`}
                      key={call.formation.id}
                      onClick={() => onPick(call.formation.id)}
                      onPointerEnter={() => onPreview(call.formation.id)}
                      onPointerLeave={() => onPreview(undefined)}
                    >
                      <div className="browser-shape">
                        <svg role="presentation" viewBox="0 0 180 96">
                          <line
                            className="shape-scrimmage"
                            strokeWidth={1}
                            x1={4}
                            x2={176}
                            y1={shape.lineOfScrimmage}
                            y2={shape.lineOfScrimmage}
                          />
                          {shape.line.map((dot, index) => (
                            <circle
                              className="shape-lineman"
                              cx={dot.x}
                              cy={dot.y}
                              key={index}
                              r={shape.man.radius}
                              strokeWidth={shape.man.ring}
                            />
                          ))}
                          {shape.art.map((stroke, index) => (
                            <polyline
                              fill="none"
                              key={index}
                              points={stroke.points}
                              stroke={stroke.stroke}
                              strokeDasharray={stroke.dash}
                              strokeWidth={1.2}
                            />
                          ))}
                          {shape.areas.map((area, index) => (
                            <g key={index}>
                              <ellipse
                                cx={area.x}
                                cy={area.y}
                                fill={area.fill}
                                opacity={0.26}
                                rx={area.radiusX}
                                ry={area.radiusY}
                              />
                              <ellipse
                                cx={area.x}
                                cy={area.y}
                                fill="none"
                                rx={area.radiusX}
                                ry={area.radiusY}
                                stroke={area.fill}
                                strokeDasharray="2.5 2"
                                strokeWidth={1.2}
                              />
                            </g>
                          ))}
                          {shape.defenders.map((dot, index) => (
                            <circle
                              className="shape-defender"
                              cx={dot.x}
                              cy={dot.y}
                              key={index}
                              r={shape.man.radius + shape.man.ring / 2}
                            />
                          ))}
                        </svg>
                      </div>
                      <div className="browser-name-row">
                        <button
                          className="browser-name"
                          onBlur={() => onPreview(undefined)}
                          onClick={(event) => {
                            event.stopPropagation();
                            onPick(call.formation.id);
                          }}
                          onFocus={() => onPreview(call.formation.id)}
                          type="button"
                        >
                          {call.formation.name}
                        </button>
                        <FavoriteStar
                          favorite={starred.has(call.formation.id)}
                          onToggle={() => onToggleFavorite(call.formation.id)}
                        />
                        {call.front === COACH_FRONT ? (
                          <button
                            aria-label={`Remove ${call.formation.name}`}
                            className="browser-remove"
                            onClick={(event) => {
                              event.stopPropagation();
                              onRemove(call.formation.id);
                            }}
                            title="Remove this defense"
                            type="button"
                          >
                            ×
                          </button>
                        ) : null}
                      </div>
                      <span className="browser-chip">
                        {call.formation.slots.length} men ·{" "}
                        {call.formation.description}
                        {onField ? <em>ON FIELD</em> : null}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
          {groups.length === 0 ? (
            <p className="browser-empty">
              {tab === "favorites"
                ? "No favorites yet — star a call to keep it here."
                : tab === "custom"
                  ? "Nothing saved yet. Set a defense on the field and save it below."
                  : "No defense matches that."}
            </p>
          ) : null}
        </div>
        <div className="browser-foot">
          <button
            aria-pressed={withAssignments}
            className={`browser-toggle${withAssignments ? " on" : ""}`}
            onClick={onToggleAssignments}
            title="Bring the coverage drops and blitz paths in with the alignment"
            type="button"
          >
            <span aria-hidden="true">{withAssignments ? "✓" : ""}</span>
            <span>With assignments</span>
          </button>
          <span>
            {withAssignments
              ? "Brings the call’s dashed zone drops and red blitz paths in with the alignment."
              : "Just the front and secondary — a triangle for each man, so you can draw your own coverage on top."}
          </span>
        </div>
        <div className="browser-foot save-foot">
          <input
            aria-label="Save the defense on the field as"
            onChange={(event) => setDraftName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              event.preventDefault();
              save();
            }}
            placeholder="Save the defense on the field as…"
            spellCheck={false}
            value={draftName}
          />
          <button
            className="browser-save"
            disabled={!canSave}
            onClick={save}
            title={
              defensivePlayerCount > 0
                ? "Save the defense on the field under Mine"
                : "Put a defense on the field first"
            }
            type="button"
          >
            Save
          </button>
          <span>{saveHint}</span>
        </div>
      </div>
    </div>
  );
}
