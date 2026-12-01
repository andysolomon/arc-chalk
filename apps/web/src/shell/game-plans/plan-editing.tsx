/**
 * Changing a Game Plan's order on a desk (#280, W-000022), from the Paper
 * kit's boards 64 and 65: a Call's grip and its menu, a Section's menu and
 * the field that renames it, "+ New Section", and the line that offers Undo
 * once a Section or a Call is removed. Every change goes through the page's
 * `revise`, so it lands on the plan as it stands behind any note or number
 * still being saved.
 */
import {
  addSection,
  moveCallInSection,
  moveCallToSection,
  moveSection,
  placeCallInSection,
  removeCall,
  removeCallFromSection,
  removeSection,
  renameSection,
  sortSectionByCode,
  type GamePlan,
} from "@chalk/domain";
import { useRef, useState, type ReactNode } from "react";
import {
  Button,
  Header,
  Keyboard,
  Menu,
  MenuItem,
  MenuSection,
  MenuTrigger,
  Popover,
  Separator,
  type Key,
} from "react-aria-components";

import { askToType, useFocusWhenAsked } from "../../components/ask-to-type";

/** How the page lets these controls change the open plan. */
export interface PlanEdit {
  /** Changes the open plan as it stands now. */
  readonly revise: (change: (current: GamePlan) => GamePlan) => void;
  /** As `revise`, then offers Undo with `text` while the plan stays as the change left it. */
  readonly removeWithUndo: (
    text: string,
    change: (current: GamePlan) => GamePlan,
  ) => void;
  readonly now: () => number;
}

export function GripMark() {
  return (
    <svg
      aria-hidden="true"
      className="kit-icon"
      fill="currentColor"
      viewBox="0 0 16 16"
    >
      {[4.5, 8, 11.5].flatMap((y) =>
        [6, 10].map((x) => <circle cx={x} cy={y} key={`${x}:${y}`} r="1.1" />),
      )}
    </svg>
  );
}

function MoreMark() {
  return (
    <svg
      aria-hidden="true"
      className="kit-icon"
      fill="currentColor"
      viewBox="0 0 16 16"
    >
      <circle cx="3.5" cy="8" r="1.1" />
      <circle cx="8" cy="8" r="1.1" />
      <circle cx="12.5" cy="8" r="1.1" />
    </svg>
  );
}

/** A "More" tile and the menu it opens beside a Call, a Section or a plan. */
export function MoreTrigger({
  label,
  kind,
  children,
}: {
  readonly label: string;
  readonly kind: "call" | "section" | "plan";
  readonly children: ReactNode;
}) {
  return (
    <MenuTrigger>
      <Button aria-label={label} className="gp-tile gp-more">
        <MoreMark />
      </Button>
      <Popover
        className="gp-popover"
        data-menu={kind}
        offset={4}
        placement="bottom end"
      >
        {children}
      </Popover>
    </MenuTrigger>
  );
}

/** A Call's menu: up, down, to another Section, out of this Section, or out of the plan. */
export function CallMenu({
  plan,
  callId,
  name,
  sectionId,
  index,
  count,
  edit,
}: {
  readonly plan: GamePlan;
  readonly callId: string;
  readonly name: string;
  /** The Section the row sits in; absent under "Unsectioned". */
  readonly sectionId: string | undefined;
  readonly index: number;
  readonly count: number;
  readonly edit: PlanEdit;
}) {
  const others = plan.sections.filter(({ id }) => id !== sectionId);
  const disabled = [
    ...(index === 0 ? ["up"] : []),
    ...(index >= count - 1 ? ["down"] : []),
  ];
  const act = (key: Key) => {
    const action = String(key);
    const now = edit.now();
    if ((action === "up" || action === "down") && sectionId) {
      edit.revise((current) =>
        moveCallInSection(current, sectionId, callId, action, now),
      );
    } else if (action.startsWith("to:")) {
      const to = action.slice(3);
      edit.revise((current) =>
        sectionId
          ? moveCallToSection(current, callId, sectionId, to, now)
          : placeCallInSection(current, callId, to, undefined, now),
      );
    } else if (action === "unlist" && sectionId) {
      edit.revise((current) =>
        removeCallFromSection(current, callId, sectionId, now),
      );
    } else if (action === "remove") {
      edit.removeWithUndo(`Removed ${name} from the plan.`, (current) =>
        removeCall(current, callId, now),
      );
    }
  };
  return (
    <MoreTrigger kind="call" label={`More for ${name}`}>
      <Menu
        aria-label={`More for ${name}`}
        className="gp-menu"
        disabledKeys={disabled}
        onAction={act}
      >
        {sectionId ? (
          <MenuSection className="gp-menu-group">
            <MenuItem className="gp-menu-row" id="up" textValue="Move up">
              <span className="gp-menu-label">Move up</span>
              <Keyboard className="gp-menu-key">⌥↑</Keyboard>
            </MenuItem>
            <MenuItem className="gp-menu-row" id="down" textValue="Move down">
              <span className="gp-menu-label">Move down</span>
              <Keyboard className="gp-menu-key">⌥↓</Keyboard>
            </MenuItem>
          </MenuSection>
        ) : null}
        {sectionId && others.length > 0 ? (
          <Separator className="gp-menu-sep" />
        ) : null}
        {others.length > 0 ? (
          <MenuSection className="gp-menu-group">
            <Header className="gp-menu-head">Move to</Header>
            {others.map((section) => (
              <MenuItem
                className="gp-menu-row"
                id={`to:${section.id}`}
                key={section.id}
                textValue={section.name}
              >
                {section.name}
              </MenuItem>
            ))}
          </MenuSection>
        ) : null}
        <Separator className="gp-menu-sep" />
        <MenuSection className="gp-menu-group">
          {sectionId ? (
            <MenuItem className="gp-menu-row" id="unlist">
              Take out of this Section
            </MenuItem>
          ) : null}
          <MenuItem className="gp-menu-row" data-tone="danger" id="remove">
            Remove from plan
          </MenuItem>
        </MenuSection>
      </Menu>
    </MoreTrigger>
  );
}

/** A Section's name on a desk, its count, and its menu; the name turns into a field to rename it. */
export function SectionHead({
  plan,
  sectionId,
  name,
  count,
  index,
  edit,
}: {
  readonly plan: GamePlan;
  readonly sectionId: string;
  readonly name: string;
  readonly count: string;
  readonly index: number;
  readonly edit: PlanEdit;
}) {
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState(name);
  // Escape closes the field without the blur that follows renaming anything.
  const cancelled = useRef(false);
  // "Rename" asked to type, so the field takes the caret with the name selected.
  const nameField = useFocusWhenAsked("game-plan-section", {
    id: sectionId,
    select: true,
  });
  const commit = () => {
    setRenaming(false);
    if (cancelled.current) return;
    if (draft.trim() && draft.trim() !== name) {
      edit.revise((current) =>
        renameSection(current, sectionId, draft, edit.now()),
      );
    }
  };
  const disabled = [
    ...(index === 0 ? ["up"] : []),
    ...(index >= plan.sections.length - 1 ? ["down"] : []),
  ];
  const act = (key: Key) => {
    const now = edit.now();
    if (key === "rename") {
      cancelled.current = false;
      setDraft(name);
      // The closing menu hands the focus back to its "More" button a frame
      // later; the field opens after that, so the caret stays in it.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          askToType("game-plan-section", sectionId);
          setRenaming(true);
        }),
      );
    } else if (key === "up" || key === "down") {
      edit.revise((current) => moveSection(current, sectionId, key, now));
    } else if (key === "sort") {
      edit.revise((current) => sortSectionByCode(current, sectionId, now));
    } else if (key === "remove") {
      edit.removeWithUndo(
        `Removed ${name}. Its calls stay in the plan.`,
        (current) => removeSection(current, sectionId, now),
      );
    }
  };
  return (
    <div className="gp-section-head">
      {renaming ? (
        <input
          aria-label="Section name"
          ref={nameField}
          className="gp-section-input"
          onBlur={commit}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
            if (event.key === "Escape") {
              cancelled.current = true;
              setRenaming(false);
            }
          }}
          spellCheck={false}
          value={draft}
        />
      ) : (
        <h2 className="gp-section-name">{name}</h2>
      )}
      <div className="gp-section-tools">
        <span className="gp-section-count">{count}</span>
        <MoreTrigger kind="section" label={`More for ${name}`}>
          <Menu
            aria-label={`More for ${name}`}
            className="gp-menu"
            disabledKeys={disabled}
            onAction={act}
          >
            <MenuItem className="gp-menu-row" id="rename">
              Rename
            </MenuItem>
            <MenuItem className="gp-menu-row" id="up">
              Move up
            </MenuItem>
            <MenuItem className="gp-menu-row" id="down">
              Move down
            </MenuItem>
            <MenuItem className="gp-menu-row" id="sort">
              Sort by call number
            </MenuItem>
            <Separator className="gp-menu-sep" />
            <MenuItem className="gp-menu-row" data-tone="danger" id="remove">
              Remove Section
            </MenuItem>
          </Menu>
        </MoreTrigger>
      </div>
    </div>
  );
}

/** "+ New Section": a field for its name, added at the end of the plan. */
export function NewSection({ edit }: { readonly edit: PlanEdit }) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const cancelled = useRef(false);
  const newField = useFocusWhenAsked("game-plan-section", { id: "new" });
  const close = () => {
    setAdding(false);
    setDraft("");
  };
  const commit = () => {
    if (draft.trim() && !cancelled.current) {
      const name = draft;
      edit.revise((current) =>
        addSection(current, { name, nowMs: edit.now() }),
      );
    }
    close();
  };
  if (!adding) {
    return (
      <Button
        className="gp-new-section"
        onPress={() => {
          askToType("game-plan-section", "new");
          cancelled.current = false;
          setAdding(true);
        }}
      >
        + New Section
      </Button>
    );
  }
  return (
    <input
      aria-label="New Section name"
      ref={newField}
      className="gp-new-section gp-section-input"
      onBlur={commit}
      onChange={(event) => setDraft(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
        if (event.key === "Escape") {
          cancelled.current = true;
          close();
        }
      }}
      placeholder="Goal line"
      spellCheck={false}
      value={draft}
    />
  );
}
