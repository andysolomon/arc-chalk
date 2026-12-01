import { useAtom } from "@effect/atom-react";
import { useCallback, useRef, type ReactNode, type Ref } from "react";
import { Button } from "react-aria-components";
import { Atom } from "effect/reactivity";

import { keepInViewport } from "../components/keep-in-viewport";
import { useDismissOnPressOutside } from "../components/page-press";
import type { SidebarRowSpec } from "../components/play-sidebar";
import type { RailParts, SidebarParts } from "./chrome";
import { SegmentedControl } from "./kit/controls";
import { ChromeIcon } from "./chrome-icons";
import { PhoneOpenPlays } from "./phone/phone-bar";

type SidebarPage = "Play" | "Field";

/** The sidebar's page outlives a fold, so ⇧. brings back the page it left. */
const sidebarPageAtom = Atom.keepAlive(Atom.make<SidebarPage>("Play"));

function SidebarRow({
  spec,
  open,
  onOpen,
  control,
  popover,
}: {
  spec: SidebarRowSpec;
  open: boolean;
  onOpen: (id: string | null) => void;
  control: Ref<HTMLButtonElement>;
  popover: Ref<HTMLDivElement>;
}) {
  const detailed = spec.detail !== undefined;
  const data = Object.fromEntries(
    Object.entries(spec.data ?? {}).map(([key, value]) => [
      `data-${key}`,
      value,
    ]),
  );
  return (
    <div className="next-sidebar-row-wrap" data-row={spec.id}>
      <button
        aria-expanded={detailed ? open : undefined}
        aria-haspopup={detailed ? "dialog" : undefined}
        aria-label={
          spec.name ?? (spec.value ? `${spec.label}, ${spec.value}` : undefined)
        }
        className="next-sidebar-row"
        data-active={open ? "true" : undefined}
        onClick={() => {
          if (detailed) onOpen(open ? null : spec.id);
          else spec.onOpen?.();
        }}
        ref={open ? control : undefined}
        title={spec.title}
        type="button"
        {...data}
      >
        <span className="next-sidebar-label">{spec.label}</span>
        {spec.value ? (
          <span className="next-sidebar-value">{spec.value}</span>
        ) : null}
      </button>
      {open && detailed ? (
        <div
          aria-label={spec.label}
          className="sidebar-popover next-sidebar-popover"
          ref={popover}
          role="group"
        >
          <div className="sidebar-popover-head">
            <span className="sidebar-popover-title">{spec.label}</span>
            {spec.aside}
          </div>
          {spec.detail}
        </div>
      ) : null}
      {spec.below}
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="next-sidebar-group">
      <h3 className="next-sidebar-head">{title}</h3>
      {children}
    </section>
  );
}

/**
 * The new shell's left sidebar, drawn from board 02 and board 05: the
 * Playbook's name, then "Play" and "Field". "Play" holds what is on the
 * field and the Library; "Field" holds what the field shows, with theme and
 * field ground a link to Settings, under Appearance. Each row opens
 * today's control beside it.
 */
export function NextSidebar({ parts }: { parts: SidebarParts }) {
  const [page, setPage] = useAtom(sidebarPageAtom);
  const { open, onOpen } = parts;
  const openControl = useRef<HTMLButtonElement>(null);
  const openPopover = useRef<HTMLDivElement>(null);
  const popover = useCallback((node: HTMLDivElement | null) => {
    openPopover.current = node;
    const release = keepInViewport(node);
    return () => {
      openPopover.current = null;
      release?.();
    };
  }, []);
  useDismissOnPressOutside(open !== null, [openControl, openPopover], () =>
    onOpen(null),
  );
  const row = (spec: SidebarRowSpec) => (
    <SidebarRow
      control={openControl}
      key={spec.id}
      onOpen={onOpen}
      open={open === spec.id}
      popover={popover}
      spec={spec}
    />
  );

  return (
    <nav
      aria-label="Sidebar"
      className="next-sidebar"
      data-drawer={parts.drawer ? "true" : undefined}
    >
      <div className="next-sidebar-top">
        <span aria-hidden="true" className="next-sidebar-mark">
          <svg viewBox="0 0 10 10">
            <polygon points="2,1 9,5 2,9" />
          </svg>
        </span>
        <span className="next-sidebar-title">{parts.playbookName}</span>
        <Button
          aria-label={parts.drawer ? "Close the sidebar" : "Fold the sidebar"}
          className="kit-tile next-sidebar-fold"
          onPress={parts.fold}
        >
          <ChromeIcon name={parts.drawer ? "close" : "sidebar"} />
        </Button>
      </div>
      {parts.openPlays ? (
        // On an iPhone the tabs fold in here (board 16).
        <PhoneOpenPlays onDone={parts.fold} parts={parts.openPlays} />
      ) : null}
      <div className="next-sidebar-switch">
        <SegmentedControl
          label="Sidebar page"
          onChange={(next) => {
            onOpen(null);
            setPage(next === "Field" ? "Field" : "Play");
          }}
          options={["Play", "Field"]}
          value={page}
        />
      </div>
      <div className="next-sidebar-body">
        {page === "Play" ? (
          <>
            {/* No board draws a Play type row. Today's header pill has
                nowhere to go in the tab bar, so it heads the Play page as
                a row of its own (W-000030). */}
            <Group title="This play">{row(parts.playType)}</Group>
            <Group title="Variations">{row(parts.library)}</Group>
            <Group title="On the field">{parts.onField.map(row)}</Group>
          </>
        ) : (
          <>
            <Group title="Field profile">
              {row({
                id: "field-profile",
                icon: "settings",
                label: parts.fieldProfile,
                value: "Settings ›",
                name: `Field profile, ${parts.fieldProfile}`,
                onOpen: () => parts.settings("field"),
              })}
            </Group>
            <Group title="Show on field">
              {parts.layers.map((layer) => (
                <button
                  aria-pressed={layer.on}
                  className="next-sidebar-row next-sidebar-layer"
                  key={layer.id}
                  onClick={() => parts.toggleLayer(layer.id)}
                  type="button"
                >
                  <span className="next-sidebar-label">{layer.name}</span>
                  <ChromeIcon name="eye" />
                </button>
              ))}
            </Group>
            {row({
              id: "appearance",
              icon: "settings",
              label: "Theme and field ground",
              value: "Settings ›",
              onOpen: () => parts.settings("appearance"),
            })}
          </>
        )}
      </div>
      <div className="next-sidebar-foot">
        <button
          onClick={() => parts.settings()}
          title="Settings — field, playbook, appearance, account"
          type="button"
        >
          Settings
        </button>
        <span aria-hidden="true">·</span>
        <button onClick={parts.actions.shortcuts} type="button">
          Shortcuts
        </button>
        <span aria-hidden="true">·</span>
        <button onClick={parts.actions.demo} type="button">
          Demo
        </button>
      </div>
    </nav>
  );
}

/**
 * The tool rail. Upright on an iPad its first tile opens the sidebar's
 * drawer (board 68), since the sidebar does not stand beside the field.
 */
export function NextRail({ parts }: { parts: RailParts }) {
  return (
    <nav aria-label="Drawing tools" className="tool-rail next-rail">
      {parts.openSidebar ? (
        <>
          <Button
            aria-label="Show the sidebar"
            className="kit-tile next-rail-sidebar"
            onPress={parts.openSidebar}
          >
            <ChromeIcon name="sidebar" />
          </Button>
          <span aria-hidden="true" className="rail-divider" />
        </>
      ) : null}
      {parts.tools}
    </nav>
  );
}
