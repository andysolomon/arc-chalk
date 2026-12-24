import type { ReactNode, Ref } from "react";

import type { PlaySettingsParts, SidebarRowSpec } from "./chrome";
import { ChromeIcon } from "./chrome-icons";

/** One of the open Play's settings, and the control it opens beside it. */
export function SettingRow({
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

/** A titled run of rows. */
export function SettingGroup({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className="next-sidebar-group">
      <h3 className="next-sidebar-head">{title}</h3>
      {children}
    </section>
  );
}

/** What the field shows, each with an eye to turn it on or off. */
export function LayerToggles({
  parts,
}: {
  parts: Pick<PlaySettingsParts, "layers" | "toggleLayer">;
}) {
  return parts.layers.map((layer) => (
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
  ));
}
