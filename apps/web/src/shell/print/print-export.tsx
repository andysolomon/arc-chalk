import {
  formatClassification,
  unitName,
  type Formation,
  type PlayDocument,
} from "@chalk/domain";
import {
  acceptSource,
  detailPresets,
  outputFormat,
  outputFormats,
  outputGroups,
  paperLabel,
  standaloneSvg,
  type OutputFormat,
  type OutputPreset,
  type OutputSourceKind,
} from "@chalk/exports";
import {
  pageKindCatalog,
  typePresetCatalog,
  type Presentation,
} from "@chalk/render";
import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  Button,
  Checkbox,
  CheckboxGroup,
  ListBox,
  ListBoxItem,
  Popover,
  Radio,
  RadioGroup,
  Select,
  SelectValue,
} from "react-aria-components";

import type { LibrarySnapshot } from "../../app/editor-runtime";
import { downloadBlob } from "../../components/export-files";
import {
  buildOutputDocument,
  outputRenderer,
  type OutputOptions,
} from "../../output/output-documents";
import { defaultOutputSpec, type OutputPorts } from "../../output/output-spec";
import {
  printInFrame,
  printInWindow,
  type PrintOutcome,
} from "../../output/print-frame";
import { SegmentedControl } from "../kit/controls";
import { fieldSheetPdf } from "./field-sheet-pdf";
import "./print-export.css";

/** What ChalkApp hands the new shell's Print & export. */
export interface PrintExportProps {
  /** The shell's tab bar; the iPhone draws its own bar in its place. */
  readonly tabBar: ReactNode;
  readonly currentPlay: PlayDocument;
  readonly formations: readonly Formation[];
  readonly presentation: Presentation;
  readonly ports: OutputPorts;
  readonly snapshot: LibrarySnapshot;
  readonly onClose: () => void;
  /** An output went out; the shell keeps it under Recent. */
  readonly onRan: (preset: Omit<OutputPreset, "id" | "atMs">) => void;
}

type Source =
  | { readonly kind: "current" }
  | { readonly kind: "selection"; readonly playIds: readonly string[] }
  | { readonly kind: "plan" }
  | { readonly kind: "book" };

type Outcome = PrintOutcome | { readonly ok: "saved" };

const SOURCE_NAMES: Record<OutputSourceKind, string> = {
  current: "Current play",
  selection: "Selected plays",
  plan: "Game plan",
  book: "Full playbook",
};
const SOURCE_KINDS = ["current", "selection", "plan", "book"] as const;

/** The boards draw the Field sheet only; W-000025 brings the other formats. */
const FIELD = outputFormat("field");
const PAGES = "1 page";

type Layout = "desktop" | "tablet" | "phone";

const PHONE_QUERY = "(max-width: 667px)";
const TABLET_QUERY = "(max-width: 1023px)";

function readLayout(): Layout {
  if (globalThis.matchMedia?.(PHONE_QUERY).matches) return "phone";
  if (globalThis.matchMedia?.(TABLET_QUERY).matches) return "tablet";
  return "desktop";
}

function subscribeLayout(onChange: () => void): () => void {
  const queries = [PHONE_QUERY, TABLET_QUERY].map((query) =>
    globalThis.matchMedia?.(query),
  );
  for (const query of queries) query?.addEventListener("change", onChange);
  return () => {
    for (const query of queries) query?.removeEventListener("change", onChange);
  };
}

/** Under 668 px the iPhone's layout, under 1024 px the iPad's (the kit's breakpoints). */
function useLayout(): Layout {
  return useSyncExternalStore(subscribeLayout, readLayout, () => "desktop");
}

/** The note at a format's right, as board 35 writes it. */
function formatNote(format: OutputFormat, source: OutputSourceKind): string {
  if (!format.sources.includes(source) && format.sources.includes("plan")) {
    return "Needs a plan";
  }
  if (!format.paper) return "File";
  return format.paper.size === "a4" ? "A4" : "Letter";
}

/**
 * Print & export in the new shell (#280, W-000024), drawn from the Paper
 * kit's boards 35 to 37. The paper sits where the field sits and its
 * Options sit where the inspector sits. On a desktop, Source and Format
 * sit where the Play sidebar sits; on an iPad they move into the Options
 * panel, which slides over the paper; on an iPhone each is a row under the
 * paper. The Field sheet prints through the browser and saves as a PDF.
 */
export function PrintExport({
  tabBar,
  currentPlay,
  formations,
  presentation,
  ports,
  snapshot,
  onClose,
  onRan,
}: PrintExportProps) {
  const layout = useLayout();
  const [source, setSource] = useState<Source>({ kind: "current" });
  const [options, setOptions] = useState<OutputOptions>(
    () => defaultOutputSpec(presentation).options,
  );
  const [library, setLibrary] = useState<readonly PlayDocument[]>();
  const [outcome, setOutcome] = useState<Outcome>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void ports.loadLibrary().then((loaded) => {
      if (!cancelled) setLibrary(loaded.plays);
    });
    return () => {
      cancelled = true;
    };
  }, [ports]);

  const plays = useMemo<readonly PlayDocument[]>(() => {
    switch (source.kind) {
      case "current":
        return [currentPlay];
      case "selection": {
        const byId = new Map(
          (library ?? [currentPlay]).map((play) => [play.id, play]),
        );
        return source.playIds.flatMap((id) => byId.get(id) ?? []);
      }
      case "plan":
        return [];
      case "book":
        return library ?? [];
    }
  }, [currentPlay, library, source]);
  const acceptance = acceptSource(FIELD, {
    kind: source.kind,
    playCount: plays.length,
  });
  const play = acceptance.ok ? plays[0] : undefined;

  const svg = useMemo(
    () => (play ? standaloneSvg(outputRenderer(options)(play)) : undefined),
    [options, play],
  );
  const typeName =
    typePresetCatalog.find(
      ({ id }) => id === (options.mono ? "print" : options.typePreset),
    )?.name ?? "Coach";

  const remember = () =>
    onRan({
      name: `${FIELD.name} — ${SOURCE_NAMES[source.kind].toLowerCase()}`,
      format: FIELD.id,
      sourceKind: source.kind,
      detail: options.detail,
      mono: options.mono,
    });

  const printHtml = () => {
    if (!play) return undefined;
    const document = buildOutputDocument(
      FIELD.id,
      {
        kind: source.kind,
        label: play.name,
        plays: [play],
        order: "",
      },
      options,
      {
        concepts: snapshot.concepts,
        formations,
        year: new Date().getFullYear(),
      },
    );
    return document.kind === "html" ? document.html : undefined;
  };

  const print = async (how: "frame" | "window") => {
    const html = printHtml();
    if (!html) return;
    setOutcome(undefined);
    const result =
      how === "window"
        ? (ports.openWindow ?? printInWindow)(html)
        : await (ports.print ?? printInFrame)(html);
    setOutcome(result);
    if (result.ok) remember();
  };

  const savePdf = async () => {
    if (!play) return;
    setOutcome(undefined);
    setBusy(true);
    try {
      const pdf = await fieldSheetPdf({
        playName: play.name,
        category: formatClassification(play),
        fieldSvg: svg ?? standaloneSvg(outputRenderer(options)(play)),
      });
      downloadBlob(`${play.name || "Play"}.pdf`, pdf);
      setOutcome({ ok: "saved" });
      remember();
    } catch {
      setOutcome({ ok: false, reason: "failed" });
    } finally {
      setBusy(false);
    }
  };

  // ⌘P prints from here, as the Print button says. The listener takes
  // this render's choices, so it is set again after each one.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "p") {
        event.preventDefault();
        void print("frame");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const pickSource = (kind: OutputSourceKind) =>
    setSource(
      kind === "selection"
        ? {
            kind,
            playIds:
              source.kind === "selection" ? source.playIds : [currentPlay.id],
          }
        : { kind },
    );
  const sourceNote = (kind: OutputSourceKind): string =>
    kind === "current"
      ? currentPlay.name
      : kind === "book"
        ? String(library?.length ?? snapshot.members.length)
        : kind === "selection" && source.kind === "selection"
          ? `${source.playIds.length} picked`
          : "";
  const setOption = <K extends keyof OutputOptions>(
    key: K,
    value: OutputOptions[K],
  ) => setOptions((current) => ({ ...current, [key]: value }));

  const picker =
    source.kind === "selection" ? (
      <PlayPicker
        chosen={source.playIds}
        onChange={(playIds) => setSource({ kind: "selection", playIds })}
        plays={library ?? [currentPlay]}
      />
    ) : null;

  const stage = (
    <Stage
      caption={`${paperLabel(FIELD.paper).toLowerCase()} · ${typeName} type`}
      chip={layout !== "phone"}
      play={play}
      reason={acceptance.ok ? undefined : acceptance.reason}
      svg={svg}
    />
  );

  const detail = (
    <Labelled label="Detail" hidden={layout === "phone"}>
      <SegmentedControl
        label="Detail"
        onChange={(name) =>
          setOption(
            "detail",
            detailPresets.find((preset) => preset.name === name)?.id ??
              options.detail,
          )
        }
        options={detailPresets.map(({ name }) => name)}
        value={
          detailPresets.find(({ id }) => id === options.detail)?.name ?? ""
        }
      />
    </Labelled>
  );
  const mono = (
    <Checkbox
      className="pe-check"
      isSelected={options.mono}
      onChange={(on) => setOption("mono", on)}
    >
      <span aria-hidden="true" className="pe-check-box">
        <PrintIcon name="check" />
      </span>
      Monochrome — for a copier
    </Checkbox>
  );
  const actions = (
    <div className="pe-actions-row">
      <Button
        className="pe-button"
        data-kind="secondary"
        isDisabled={!play || busy}
        onPress={() => void savePdf()}
      >
        Save as PDF…
      </Button>
      <Button
        className="pe-button"
        data-kind="primary"
        isDisabled={!play}
        onPress={() => void print("frame")}
      >
        Print…
        <kbd aria-hidden="true" className="pe-keys">
          ⌘P
        </kbd>
      </Button>
    </div>
  );
  const said = outcome ? <OutcomeLine outcome={outcome} /> : null;

  if (layout === "phone") {
    return (
      <div
        aria-label="Print & export"
        className="pe"
        data-layout="phone"
        role="region"
      >
        <div className="pe-phone-bar">
          <Button aria-label="Back" className="kit-tile" onPress={onClose}>
            <PrintIcon name="back" />
          </Button>
          <div className="pe-page-title">
            <h1>Print &amp; export</h1>
            <span>
              {FIELD.name}
              {play ? ` · ${PAGES}` : ""}
            </span>
          </div>
        </div>
        {stage}
        <SourcePicker
          kinds={SOURCE_KINDS}
          note={sourceNote}
          onChange={pickSource}
          value={source.kind}
          variant="row"
        />
        <FormatPicker variant="row" />
        <div className="pe-phone-options">
          {picker}
          <h2 className="pe-step">3 · Options</h2>
          {detail}
          {mono}
          {said}
        </div>
        <div className="pe-foot">{actions}</div>
      </div>
    );
  }

  const optionsPanel = (
    <aside aria-label="Options" className="pe-options">
      {layout === "tablet" ? (
        <>
          <PanelHead onClose={onClose} />
          <div className="pe-options-section">
            <Labelled label="1 · Source">
              <SourcePicker
                kinds={SOURCE_KINDS}
                note={sourceNote}
                onChange={pickSource}
                value={source.kind}
                variant="well"
              />
            </Labelled>
            {picker}
            <Labelled label="2 · Format">
              <FormatPicker variant="well" />
            </Labelled>
          </div>
        </>
      ) : (
        <div className="pe-options-head">
          <h2 className="pe-step">3 · Options</h2>
          <span className="pe-pill">{FIELD.name}</span>
        </div>
      )}
      <div className="pe-options-section">
        {layout === "tablet" ? (
          <h2 className="pe-section-title">3 · Options</h2>
        ) : null}
        {detail}
        <Labelled label="Page">
          <WellPicker
            aside={pageKindCatalog
              .filter(({ id }) => id !== options.pageKind)
              .slice(0, 2)
              .map(({ name }) => name)
              .join(", ")
              .concat("…")}
            label="Page"
            onChange={(id) =>
              setOption(
                "pageKind",
                pageKindCatalog.find((kind) => kind.id === id)?.id ??
                  options.pageKind,
              )
            }
            options={pageKindCatalog.map(({ id, name }) => ({ id, name }))}
            value={options.pageKind}
          />
        </Labelled>
        <Labelled label="Type">
          <SegmentedControl
            label="Type"
            onChange={(name) =>
              setOption(
                "typePreset",
                typePresetCatalog.find((preset) => preset.name === name)?.id ??
                  options.typePreset,
              )
            }
            options={typePresetCatalog.map(({ name }) => name)}
            value={
              typePresetCatalog.find(({ id }) => id === options.typePreset)
                ?.name ?? ""
            }
          />
        </Labelled>
        {mono}
      </div>
      <section aria-label="What prints" className="pe-options-section">
        <div className="pe-section-head">
          <h2 className="pe-section-title">What prints</h2>
          {play ? <span>{PAGES}</span> : null}
        </div>
        <Summary label="Format" value={FIELD.name} />
        <Summary
          label="Source"
          value={
            play
              ? `${play.name} · ${unitName(play.unit)}`
              : SOURCE_NAMES[source.kind]
          }
        />
        <Summary label="Paper" value={paperLabel(FIELD.paper)} />
      </section>
      <div className="pe-spacer" />
      <div className="pe-foot">
        {actions}
        <Button
          className="pe-button"
          data-kind="quiet"
          isDisabled={!play}
          onPress={() => void print("window")}
        >
          Open in a new tab
        </Button>
        {said ?? (
          <span className="pe-note">
            Save as PDF saves the sheet to your downloads. Print opens the
            browser&apos;s print dialog.
          </span>
        )}
      </div>
    </aside>
  );

  return (
    <div className="pe" data-layout={layout}>
      {tabBar}
      <div aria-label="Print & export" className="pe-body" role="region">
        {layout === "desktop" ? (
          <aside aria-label="Source and format" className="pe-steps">
            <PanelHead onClose={onClose} keys />
            <div className="pe-steps-scroll">
              <RadioGroup
                aria-label="Source"
                className="pe-radios"
                onChange={(kind) => pickSource(kind as OutputSourceKind)}
                value={source.kind}
              >
                <h2 className="pe-step-head">1 · Source</h2>
                {SOURCE_KINDS.map((kind) => (
                  <Fragment key={kind}>
                    <Radio className="pe-radio" value={kind}>
                      <span aria-hidden="true" className="pe-radio-dot" />
                      <span className="pe-radio-label">
                        {SOURCE_NAMES[kind]}
                      </span>
                      <span className="pe-radio-note">{sourceNote(kind)}</span>
                    </Radio>
                    {/* The plays a selection prints, under its own choice. */}
                    {kind === "selection" ? picker : null}
                  </Fragment>
                ))}
              </RadioGroup>
              <hr className="pe-rule" />
              <RadioGroup
                aria-label="Format"
                className="pe-radios"
                value={FIELD.id}
              >
                <h2 className="pe-step-head">2 · Format</h2>
                {outputGroups.map((group) => (
                  <div className="pe-format-group" key={group}>
                    <div className="pe-group-head">{group}</div>
                    {outputFormats
                      .filter((format) => format.group === group)
                      .map((format) => (
                        <Radio
                          className="pe-format"
                          isDisabled={format.id !== FIELD.id}
                          key={format.id}
                          value={format.id}
                        >
                          <span className="pe-radio-label">{format.name}</span>
                          <span className="pe-radio-note">
                            {formatNote(format, source.kind)}
                          </span>
                        </Radio>
                      ))}
                  </div>
                ))}
              </RadioGroup>
            </div>
          </aside>
        ) : null}
        {stage}
        {optionsPanel}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------------ */

function PanelHead({
  onClose,
  keys = false,
}: {
  readonly onClose: () => void;
  readonly keys?: boolean;
}) {
  return (
    <div className="pe-panel-head">
      <h1 className="pe-title">
        <PrintIcon name="print" />
        Print &amp; export
      </h1>
      <Button className="pe-button" data-kind="secondary" onPress={onClose}>
        Back
        {keys ? (
          <kbd aria-hidden="true" className="pe-keys">
            esc
          </kbd>
        ) : null}
      </Button>
    </div>
  );
}

/** The paper where the field sits: the sheet as it prints, or why nothing does. */
function Stage({
  caption,
  chip,
  play,
  reason,
  svg,
}: {
  readonly caption: string;
  readonly chip: boolean;
  readonly play: PlayDocument | undefined;
  readonly reason: string | undefined;
  readonly svg: string | undefined;
}) {
  const src = useMemo(
    () =>
      svg
        ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
        : undefined,
    [svg],
  );
  return (
    <div aria-label="Paper" className="pe-stage" role="region">
      {chip ? (
        <div className="pe-chip">
          <PrintIcon name="print" />
          {FIELD.name}
          {play ? ` · ${PAGES}` : ""}
        </div>
      ) : null}
      {play && src ? (
        <>
          <div aria-label="Field sheet" className="pe-paper" role="img">
            <div className="pe-paper-inner">
              <div className="pe-paper-head">
                <span className="pe-paper-title">{play.name}</span>
                <span className="pe-paper-cat">
                  {formatClassification(play)}
                </span>
              </div>
              <img alt="" className="pe-paper-field" src={src} />
            </div>
          </div>
          <span className="pe-caption">{caption}</span>
        </>
      ) : (
        <p className="pe-blocked" role="alert">
          {reason ?? "There is nothing to print here yet."}
        </p>
      )}
    </div>
  );
}

function Labelled({
  label,
  hidden = false,
  children,
}: {
  readonly label: string;
  readonly hidden?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <div className="pe-labelled">
      {hidden ? null : (
        <span aria-hidden="true" className="pe-label">
          {label}
        </span>
      )}
      {children}
    </div>
  );
}

function Summary({
  label,
  value,
}: {
  readonly label: string;
  readonly value: string;
}) {
  return (
    <div className="pe-summary">
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}

function OutcomeLine({ outcome }: { readonly outcome: Outcome }) {
  return (
    <p
      aria-label="Outcome"
      className="pe-note"
      data-failed={outcome.ok === false ? "" : undefined}
      role="status"
    >
      {outcome.ok === "saved"
        ? "Saved to your downloads."
        : outcome.ok === true
          ? outcome.via === "window"
            ? "Opened in a new tab and sent to print."
            : "Sent to print."
          : outcome.reason === "blocked"
            ? "The browser blocked the new tab. Print from here instead, or allow pop-ups for Chalk and try again."
            : "Printing did not start. Try again, or open in a new tab."}
    </p>
  );
}

/** The plays a selection prints, picked by hand. */
function PlayPicker({
  chosen,
  onChange,
  plays,
}: {
  readonly chosen: readonly string[];
  readonly onChange: (playIds: readonly string[]) => void;
  readonly plays: readonly PlayDocument[];
}) {
  return (
    <CheckboxGroup
      aria-label="Plays to pick"
      className="pe-picks"
      onChange={(ids) =>
        // Kept in the order picked, as today's selection prints them.
        onChange([
          ...chosen.filter((id) => ids.includes(id)),
          ...ids.filter((id) => !chosen.includes(id)),
        ])
      }
      value={[...chosen]}
    >
      {plays.map((play) => (
        <Checkbox className="pe-check" key={play.id} value={play.id}>
          <span aria-hidden="true" className="pe-check-box">
            <PrintIcon name="check" />
          </span>
          <span className="pe-pick-name">{play.name}</span>
        </Checkbox>
      ))}
    </CheckboxGroup>
  );
}

interface PickOption {
  readonly id: string;
  readonly name: string;
  readonly disabled?: boolean;
}

/** The theme and density a popover takes from its trigger, as the kit's Picker does. */
function scopeOf(element: Element | null) {
  return {
    theme: element?.closest<HTMLElement>("[data-theme]")?.dataset.theme,
    density: element?.closest<HTMLElement>("[data-density]")?.dataset.density,
  };
}

/**
 * A list that opens from a well (the iPad's pickers) or from a row (the
 * iPhone's): the value, what it notes, and a chevron.
 */
function WellPicker({
  label,
  options,
  value,
  onChange,
  aside,
  rowLabel,
  variant = "well",
}: {
  readonly label: string;
  /** What a row shows at its left, such as "1 · Source". */
  readonly rowLabel?: string;
  readonly options: readonly PickOption[];
  readonly value: string;
  readonly onChange: (id: string) => void;
  readonly aside: string;
  readonly variant?: "well" | "row";
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [scope, setScope] = useState(() => scopeOf(null));
  return (
    <Select
      aria-label={label}
      className="kit-picker"
      disabledKeys={options.filter((o) => o.disabled).map(({ id }) => id)}
      onChange={(key) => {
        if (typeof key === "string") onChange(key);
      }}
      onOpenChange={(isOpen) => {
        if (isOpen) setScope(scopeOf(ref.current));
      }}
      ref={ref}
      value={value}
    >
      {variant === "row" ? (
        <Button className="pe-value-row">
          <span className="pe-value-label">{rowLabel ?? label}</span>
          <SelectValue className="pe-value" />
          <PrintIcon name="chevronRight" />
        </Button>
      ) : (
        <Button className="kit-control">
          <SelectValue className="kit-control-label" />
          <span className="kit-control-aside">
            {aside}
            <PrintIcon name="chevronDown" />
          </span>
        </Button>
      )}
      <Popover
        className="kit-popover"
        data-density={scope.density}
        data-theme={scope.theme}
        offset={4}
        placement="bottom start"
      >
        <ListBox className="kit-list">
          {options.map((option) => (
            <ListBoxItem
              className="kit-list-row"
              id={option.id}
              key={option.id}
              textValue={option.name}
            >
              {option.name}
            </ListBoxItem>
          ))}
        </ListBox>
      </Popover>
    </Select>
  );
}

function SourcePicker({
  kinds,
  note,
  value,
  onChange,
  variant,
}: {
  readonly kinds: readonly OutputSourceKind[];
  readonly note: (kind: OutputSourceKind) => string;
  readonly value: OutputSourceKind;
  readonly onChange: (kind: OutputSourceKind) => void;
  readonly variant: "well" | "row";
}) {
  return (
    <WellPicker
      aside={note(value)}
      label="Source"
      rowLabel="1 · Source"
      onChange={(id) => onChange(id as OutputSourceKind)}
      options={kinds.map((kind) => ({ id: kind, name: SOURCE_NAMES[kind] }))}
      value={value}
      variant={variant}
    />
  );
}

function FormatPicker({ variant }: { readonly variant: "well" | "row" }) {
  return (
    <WellPicker
      aside={formatNote(FIELD, "current")}
      label="Format"
      rowLabel="2 · Format"
      onChange={() => undefined}
      options={outputFormats.map((format) => ({
        id: format.id,
        name: format.name,
        disabled: format.id !== FIELD.id,
      }))}
      value={FIELD.id}
      variant={variant}
    />
  );
}

const ICON_PATHS = {
  print:
    "M4.5 5.5V2.5h7v3M4.5 11H3a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1V10a1 1 0 0 1-1 1h-1.5M4.5 9h7v4.5h-7V9z",
  check: "M3.5 8.5l3 3 6-6.5",
  chevronDown: "M4.5 6.5L8 10l3.5-3.5",
  chevronRight: "M6.5 4.5L10 8l-3.5 3.5",
  back: "M9.5 4L5.5 8l4 4",
} as const;

/** The kit's marks this screen draws beyond the controls' own (`primitives.ts`). */
function PrintIcon({ name }: { readonly name: keyof typeof ICON_PATHS }) {
  return (
    <svg
      aria-hidden="true"
      className="kit-icon pe-icon"
      data-icon={name}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.45}
      viewBox="0 0 16 16"
    >
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}
