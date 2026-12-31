import {
  formatClassification,
  revisionRows,
  unitName,
  type Formation,
  type PlayDocument,
} from "@chalk/domain";
import {
  acceptSource,
  bookEntriesOf,
  detailPresets,
  outputFormat,
  outputFormats,
  outputGroups,
  paperLabel,
  previewCss,
  standaloneSvg,
  withPreviewCss,
  wristbandFit,
  type Acceptance,
  type BookConfigs,
  type OutputFormat,
  type OutputFormatId,
  type OutputPaper,
  type OutputPreset,
  type OutputSourceKind,
  type PageMap,
} from "@chalk/exports";
import {
  pageKindCatalog,
  typePresetCatalog,
  type Presentation,
} from "@chalk/render";
import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  Button,
  CheckboxGroup,
  Radio,
  RadioGroup,
} from "react-aria-components";

import type { LibrarySnapshot } from "../../app/editor-runtime";
import { downloadBlob } from "../../components/export-files";
import {
  buildOutputDocument,
  outputRenderer,
  type OutputOptions,
} from "../../output/output-documents";
import {
  defaultOutputSpec,
  type OutputPorts,
  type OutputSpec,
  type SourceChoice,
} from "../../output/output-spec";
import { measureBookPages, samePageMap } from "../../output/paginate";
import {
  estimatePages,
  printInFrame,
  printInWindow,
  type PageEstimate,
  type PrintOutcome,
} from "../../output/print-frame";
import { SegmentedControl } from "../kit/controls";
import { documentPdf } from "./document-pdf";
import { fieldSheetPdf } from "./field-sheet-pdf";
import { useFormatConfigs } from "./format-configs";
import {
  BinderOptions,
  CallSheetOptions,
  HandoutOptions,
  OrderBlock,
  PlanBlock,
  WristbandOptions,
} from "./format-options";
import { PreviewFrame } from "./preview-frame";
import { Check, Labelled, Note, PrintIcon, WellPicker } from "./print-parts";
import { usePrintSource } from "./print-source";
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
  /** Where the screen opens: a format and a source a Recent entry names. */
  readonly initial?: OutputSpec;
}

type Outcome = PrintOutcome | { readonly ok: "saved" };

const SOURCE_NAMES: Record<OutputSourceKind, string> = {
  current: "Current play",
  selection: "Selected plays",
  plan: "Game plan",
  book: "Full playbook",
};
const SOURCE_KINDS = ["current", "selection", "plan", "book"] as const;

/**
 * The formats this screen prints: the Field sheet (W-000024), the four
 * W-000025 brings, and the Install page (W-000030). The rest wait for their
 * own boards.
 */
const PRINTS = [
  "field",
  "callSheet",
  "wristband",
  "binder",
  "handout",
  "install",
] as const satisfies readonly OutputFormatId[];
type PrintFormatId = (typeof PRINTS)[number];

function prints(id: OutputFormatId): id is PrintFormatId {
  return (PRINTS as readonly OutputFormatId[]).includes(id);
}
const FIELD = outputFormat("field");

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

/** The note at a format's right, as boards 35 and 50 to 53 write it. */
function formatNote(format: OutputFormat, source: OutputSourceKind): string {
  if (!format.sources.includes(source)) {
    if (format.takes === "one") return "One play";
    return format.sources.length === 1 && format.sources[0] === "plan"
      ? "Needs a plan"
      : "Multiple plays";
  }
  if (!format.paper) return "File";
  return format.paper.size === "a4" ? "A4" : "Letter";
}

/** A book's paper is the book's own choice; the catalogue's is the default. */
function formatPaper(
  format: OutputFormat,
  books: BookConfigs,
): OutputPaper | undefined {
  if (format.id === "binder") {
    return {
      size: books.binder.paper,
      orientation: "portrait",
      marginIn: 0.5,
      // The punch-side gutter narrows the printed column; the preview
      // wraps and paginates at that width.
      gutterIn: books.binder.gutterIn,
    };
  }
  if (format.id === "handout") {
    return {
      size: books.handout.paper,
      orientation: books.handout.orientation,
      marginIn: 0.5,
    };
  }
  return format.paper;
}

const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;

/**
 * Print & export in the new shell (#280), drawn from the Paper kit's
 * boards 35 to 37 (W-000024) and 50 to 54 (W-000025). The paper sits where
 * the field sits and its Options sit where the inspector sits. On a
 * desktop, Source and Format sit where the Play sidebar sits; on an iPad
 * they move into the Options panel, which slides over the paper; on an
 * iPhone each is a row under the paper. The Field sheet, the coordinator
 * call sheet, the wristband, the binder and the handout each print through
 * the browser and save as a PDF built here.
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
  initial,
}: PrintExportProps) {
  const layout = useLayout();
  const [formatId, setFormatId] = useState<PrintFormatId>(() =>
    initial && prints(initial.format) ? initial.format : "field",
  );
  const [source, setSource] = useState<SourceChoice>(
    () => initial?.source ?? { kind: "current" },
  );
  const [options, setOptions] = useState<OutputOptions>(
    () => initial?.options ?? defaultOutputSpec(presentation).options,
  );
  const [outcome, setOutcome] = useState<Outcome>();
  const [busy, setBusy] = useState(false);

  const read = usePrintSource({ ports, currentPlay, snapshot, source });
  const { resolved, plan, revision, loading } = read;
  const format = outputFormat(formatId);
  const isField = formatId === "field";
  // The plan the sheet is laid out from: the Prepared Revision's own copy
  // when the packet prints, so a section renamed in the live plan since
  // still prints as it was prepared.
  const sheetPlan =
    source.kind === "plan" && source.copy === "revision" && revision
      ? revision.plan
      : plan;
  const configs = useFormatConfigs({
    ports,
    plan,
    sheetPlan,
    packet: resolved.revision,
  });
  const paper = formatPaper(format, configs.books);

  const factsFor = (candidate: OutputFormat): Acceptance =>
    loading
      ? { ok: false, reason: "Reading the plan…" }
      : acceptSource(candidate, {
          kind: source.kind,
          playCount: resolved.plays.length,
          ...(source.kind === "plan"
            ? { prepared: source.copy === "current" || revision !== undefined }
            : {}),
        });
  const acceptance = factsFor(format);

  /* The Field sheet: one Play, drawn in the page. */
  const play = isField && acceptance.ok ? resolved.plays[0] : undefined;
  const svg = useMemo(
    () => (play ? standaloneSvg(outputRenderer(options)(play)) : undefined),
    [options, play],
  );
  const typeName =
    typePresetCatalog.find(
      ({ id }) => id === (options.mono ? "print" : options.typePreset),
    )?.name ?? "Coach";

  /* The other four: a document, previewed as it prints. */
  const [pageMap, setPageMap] = useState<{
    readonly key: string;
    readonly map: PageMap;
  }>();
  // The binder's page numbers depend on the layout they are measured in; a
  // map measured for another source, layout or paper is not reused.
  const bookKey = `${formatId}:${resolved.label}:${resolved.plays.length}:${resolved.order}:${JSON.stringify(configs.books.binder)}:${options.detail}:${options.mono}`;
  const optionsInUse = useMemo<OutputOptions>(() => {
    if (formatId === "callSheet" && configs.sheet) {
      return { ...options, callSheet: configs.sheet };
    }
    if (formatId === "wristband" && configs.band) {
      return { ...options, wristband: configs.band };
    }
    if (formatId === "binder" || formatId === "handout") {
      return {
        ...options,
        books: configs.books,
        ...(pageMap && pageMap.key === bookKey ? { pageMap: pageMap.map } : {}),
      };
    }
    return options;
  }, [
    bookKey,
    configs.band,
    configs.books,
    configs.sheet,
    formatId,
    options,
    pageMap,
  ]);
  const document = useMemo(
    () =>
      !isField && acceptance.ok
        ? buildOutputDocument(formatId, resolved, optionsInUse, {
            concepts: read.concepts,
            formations,
            year: new Date().getFullYear(),
          })
        : undefined,
    [
      acceptance.ok,
      formatId,
      formations,
      isField,
      optionsInUse,
      read.concepts,
      resolved,
    ],
  );
  const documentHtml = document?.kind === "html" ? document.html : undefined;
  const previewHtml = useMemo(
    () =>
      documentHtml && paper
        ? withPreviewCss(documentHtml, previewCss(paper, options.mono))
        : undefined,
    [documentHtml, options.mono, paper],
  );
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [measured, setMeasured] = useState<{
    readonly html: string;
    readonly estimate: PageEstimate;
  }>();
  const estimate =
    measured && measured.html === previewHtml ? measured.estimate : undefined;
  // The page count is read off the preview's own layout once it has one.
  const measure = useCallback(() => {
    const doc = frameRef.current?.contentDocument;
    if (!doc?.body || !paper || !previewHtml) return;
    setMeasured({ html: previewHtml, estimate: estimatePages(doc, paper) });
    if (formatId === "binder") {
      // Page numbers as laid out; a second pass writes them into the book.
      const map = measureBookPages(doc, paper);
      setPageMap((current) =>
        current?.key === bookKey && samePageMap(current.map, map)
          ? current
          : { key: bookKey, map },
      );
    }
  }, [bookKey, formatId, paper, previewHtml]);

  const ready = isField ? Boolean(play) : Boolean(documentHtml);
  const pages = isField
    ? play
      ? "1 page"
      : ""
    : estimate
      ? plural(estimate.pages, "page", "pages")
      : "";
  const blocked = !acceptance.ok
    ? acceptance.reason
    : document?.kind === "empty"
      ? document.reason
      : undefined;

  const remember = () =>
    onRan({
      name: `${format.name} — ${SOURCE_NAMES[source.kind].toLowerCase()}`,
      format: format.id,
      sourceKind: source.kind,
      detail: options.detail,
      mono: options.mono,
    });

  const printHtml = (): string | undefined => {
    if (!isField) return documentHtml;
    if (!play) return undefined;
    const built = buildOutputDocument(
      FIELD.id,
      { kind: source.kind, label: play.name, plays: [play], order: "" },
      options,
      {
        concepts: snapshot.concepts,
        formations,
        year: new Date().getFullYear(),
      },
    );
    return built.kind === "html" ? built.html : undefined;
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
    if (!ready) return;
    setOutcome(undefined);
    setBusy(true);
    try {
      if (isField && play) {
        const pdf = await fieldSheetPdf({
          playName: play.name,
          category: formatClassification(play),
          fieldSvg: svg ?? standaloneSvg(outputRenderer(options)(play)),
        });
        downloadBlob(`${play.name || "Play"}.pdf`, pdf);
      } else if (documentHtml && paper) {
        const title = `${resolved.label} — ${format.name}`;
        const pdf = await documentPdf({
          html: documentHtml,
          paper,
          mono: options.mono,
          title,
        });
        downloadBlob(`${title}.pdf`, pdf);
      } else {
        return;
      }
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

  const pickSource = (kind: OutputSourceKind) => {
    setOutcome(undefined);
    setSource(
      kind === "selection"
        ? {
            kind,
            playIds:
              source.kind === "selection" ? source.playIds : [currentPlay.id],
          }
        : kind === "plan"
          ? {
              kind,
              planId:
                source.kind === "plan"
                  ? source.planId
                  : (read.plans[0]?.id ?? ""),
              copy: "revision",
            }
          : { kind },
    );
  };
  const pickFormat = (id: OutputFormatId) => {
    if (!prints(id)) return;
    setOutcome(undefined);
    setFormatId(id);
  };
  const sourceNote = (kind: OutputSourceKind): string =>
    kind === "current"
      ? currentPlay.name
      : kind === "book"
        ? String(read.library?.length ?? snapshot.members.length)
        : kind === "selection" && source.kind === "selection"
          ? `${source.playIds.length} picked`
          : kind === "plan" && plan
            ? plan.name
            : "";
  const setOption = <K extends keyof OutputOptions>(
    key: K,
    value: OutputOptions[K],
  ) => setOptions((current) => ({ ...current, [key]: value }));

  // What the chosen source needs under it: the plays a selection prints,
  // the plan a Game plan prints, the order a Full playbook prints in.
  const sourceBlock =
    source.kind === "selection" ? (
      <PlayPicker
        chosen={source.playIds}
        onChange={(playIds) => setSource({ kind: "selection", playIds })}
        plays={read.library ?? [currentPlay]}
      />
    ) : source.kind === "plan" ? (
      <PlanBlock
        onChange={(next) => setSource({ ...source, ...next })}
        plan={plan}
        plans={read.plans}
        revision={revision}
        source={source}
      />
    ) : source.kind === "book" ? (
      <OrderBlock
        hasInstallOrder={read.hasInstallOrder}
        onChange={(order) => setSource({ kind: "book", order })}
        order={source.order ?? read.startingOrder}
      />
    ) : null;

  const caption = isField
    ? `${paperLabel(FIELD.paper).toLowerCase()} · ${typeName} type`
    : paper
      ? `${paperLabel(paper).toLowerCase()} · ${captionTail()}`
      : "";
  function captionTail(): string {
    switch (formatId) {
      case "callSheet":
        return resolved.revision
          ? plural(
              revisionRows(resolved.revision).reduce(
                (sum, section) => sum + section.calls.length,
                0,
              ),
              "call",
              "calls",
            )
          : plural(resolved.plays.length, "play", "plays");
      case "wristband":
        return resolved.revision && configs.band
          ? plural(
              wristbandFit(resolved.revision, configs.band).inserts,
              "insert",
              "inserts",
            )
          : plural(resolved.plays.length, "play", "plays");
      case "binder": {
        const gutter = configs.books.binder.gutterIn;
        return `${gutter === 0.5 ? "half-inch" : `${gutter} in`} gutter`;
      }
      case "field":
        return "";
      case "handout":
        return `${configs.books.handout.up}-up`;
      case "install":
        return `${typeName} type`;
    }
  }

  const stage = isField ? (
    <Stage
      caption={caption}
      chip={layout !== "phone"}
      pages={pages}
      play={play}
      reason={acceptance.ok ? undefined : acceptance.reason}
      svg={svg}
    />
  ) : (
    <div
      aria-label="Paper"
      className="pe-stage"
      data-kind="document"
      role="region"
    >
      {layout !== "phone" ? (
        <div className="pe-chip">
          <PrintIcon name="print" />
          {format.name}
          {pages ? ` · ${pages}` : ""}
        </div>
      ) : null}
      {previewHtml && paper ? (
        <>
          <PreviewFrame
            frameRef={frameRef}
            html={previewHtml}
            onLoad={measure}
            paper={paper}
          />
          <span className="pe-caption">{caption}</span>
        </>
      ) : (
        <p className="pe-blocked" role="alert">
          {blocked ?? "There is nothing to print here yet."}
        </p>
      )}
    </div>
  );

  const detail = (
    <Labelled label="Detail" hidden={layout === "phone" && isField}>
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
    <Check isSelected={options.mono} onChange={(on) => setOption("mono", on)}>
      Monochrome — for a copier
    </Check>
  );

  /* Each format's own Options. */
  const formatOptions = (() => {
    switch (formatId) {
      case "field":
        return null;
      case "callSheet":
        return source.kind === "plan" &&
          sheetPlan &&
          resolved.revision &&
          configs.sheet ? (
          <CallSheetOptions
            config={configs.sheet}
            onChange={configs.setSheet}
            plan={sheetPlan}
            revision={resolved.revision}
          />
        ) : (
          <Note>
            This format fixes its own detail and colour. From a Game plan&apos;s
            prepared copy, it is laid out by the plan&apos;s sections.
          </Note>
        );
      case "wristband":
        return (
          <>
            {detail}
            {mono}
            {source.kind === "plan" && resolved.revision && configs.band ? (
              <WristbandOptions
                config={configs.band}
                onChange={configs.setBand}
                revision={resolved.revision}
              />
            ) : null}
          </>
        );
      case "binder":
        return (
          <BinderOptions
            configs={configs.books}
            detail={detail}
            mono={mono}
            onChange={configs.setBooks}
          />
        );
      case "install":
        return (
          <>
            {detail}
            {mono}
          </>
        );
      case "handout":
        return (
          <HandoutOptions
            configs={configs.books}
            detail={detail}
            entries={bookEntriesOf(resolved)}
            mono={mono}
            onChange={configs.setBooks}
          />
        );
    }
  })();

  const actions = (
    <div className="pe-actions-row">
      <Button
        className="pe-button"
        data-kind="secondary"
        isDisabled={!ready || busy}
        onPress={() => void savePdf()}
      >
        Save as PDF…
      </Button>
      <Button
        className="pe-button"
        data-kind="primary"
        isDisabled={!ready}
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
  const printableFormats = outputFormats.filter((candidate) =>
    prints(candidate.id),
  );
  const formatPicker = (variant: "well" | "row") => (
    <WellPicker
      aside={formatNote(format, source.kind)}
      label="Format"
      rowLabel="2 · Format"
      onChange={(id) => pickFormat(id as OutputFormatId)}
      options={printableFormats.map((candidate) => ({
        id: candidate.id,
        name: candidate.name,
      }))}
      value={format.id}
      variant={variant}
    />
  );
  const sourcePicker = (variant: "well" | "row") => (
    <WellPicker
      aside={sourceNote(source.kind)}
      label="Source"
      rowLabel="1 · Source"
      onChange={(id) => pickSource(id as OutputSourceKind)}
      options={SOURCE_KINDS.map((kind) => ({
        id: kind,
        name: SOURCE_NAMES[kind],
      }))}
      value={source.kind}
      variant={variant}
    />
  );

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
              {format.name}
              {pages ? ` · ${pages}` : ""}
            </span>
          </div>
        </div>
        {stage}
        {sourcePicker("row")}
        {formatPicker("row")}
        <div className="pe-phone-options">
          {sourceBlock}
          <h2 className="pe-step">3 · Options</h2>
          {isField ? (
            <>
              {detail}
              {mono}
            </>
          ) : (
            formatOptions
          )}
          {said}
        </div>
        <div className="pe-foot">{actions}</div>
      </div>
    );
  }

  const summary = isField ? (
    <>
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
    </>
  ) : (
    <>
      <Summary label="Format" value={format.name} />
      <Summary
        label="Source"
        value={[
          resolved.label,
          resolved.unit,
          plural(resolved.plays.length, "play", "plays"),
          resolved.kind === "book" ? resolved.order : undefined,
        ]
          .filter(Boolean)
          .join(" · ")}
      />
      {resolved.copy ? <Summary label="Copy" value={resolved.copy} /> : null}
      <Summary label="Paper" value={paperLabel(paper)} />
    </>
  );

  const optionsPanel = (
    <aside aria-label="Options" className="pe-options">
      <div className="pe-options-scroll">
        {layout === "tablet" ? (
          <>
            <PanelHead onClose={onClose} />
            <div className="pe-options-section">
              <Labelled label="1 · Source">{sourcePicker("well")}</Labelled>
              {sourceBlock}
              <Labelled label="2 · Format">{formatPicker("well")}</Labelled>
            </div>
          </>
        ) : (
          <div className="pe-options-head">
            <h2 className="pe-step">3 · Options</h2>
            <span className="pe-pill">{format.name}</span>
          </div>
        )}
        <div className="pe-options-section">
          {layout === "tablet" ? (
            <h2 className="pe-section-title">3 · Options</h2>
          ) : null}
          {isField ? (
            <>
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
                  options={pageKindCatalog.map(({ id, name }) => ({
                    id,
                    name,
                  }))}
                  value={options.pageKind}
                />
              </Labelled>
              <Labelled label="Type">
                <SegmentedControl
                  label="Type"
                  onChange={(name) =>
                    setOption(
                      "typePreset",
                      typePresetCatalog.find((preset) => preset.name === name)
                        ?.id ?? options.typePreset,
                    )
                  }
                  options={typePresetCatalog.map(({ name }) => name)}
                  value={
                    typePresetCatalog.find(
                      ({ id }) => id === options.typePreset,
                    )?.name ?? ""
                  }
                />
              </Labelled>
              {mono}
            </>
          ) : (
            formatOptions
          )}
        </div>
        <section aria-label="What prints" className="pe-options-section">
          <div className="pe-section-head">
            <h2 className="pe-section-title">What prints</h2>
            {pages ? <span>{pages}</span> : null}
          </div>
          {summary}
        </section>
        <div className="pe-spacer" />
      </div>
      <div className="pe-foot">
        {actions}
        <Button
          className="pe-button"
          data-kind="quiet"
          isDisabled={!ready}
          onPress={() => void print("window")}
        >
          Open in a new tab
        </Button>
        {said ?? (
          <span className="pe-note">
            {isField
              ? "Save as PDF saves the sheet to your downloads. Print opens the browser's print dialog."
              : "Save as PDF saves every page to your downloads. Print opens the browser's print dialog."}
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
                    {/* What the source needs, under its own choice. */}
                    {kind === source.kind ? sourceBlock : null}
                  </Fragment>
                ))}
              </RadioGroup>
              <hr className="pe-rule" />
              <RadioGroup
                aria-label="Format"
                className="pe-radios"
                onChange={(id) => pickFormat(id as OutputFormatId)}
                value={format.id}
              >
                <h2 className="pe-step-head">2 · Format</h2>
                {outputGroups
                  .filter((group) =>
                    printableFormats.some(
                      (candidate) => candidate.group === group,
                    ),
                  )
                  .map((group) => (
                    <div className="pe-format-group" key={group}>
                      <div className="pe-group-head">{group}</div>
                      {printableFormats
                        .filter((candidate) => candidate.group === group)
                        .map((candidate) => (
                          <Radio
                            className="pe-format"
                            data-unfit={factsFor(candidate).ok ? undefined : ""}
                            isDisabled={!prints(candidate.id)}
                            key={candidate.id}
                            value={candidate.id}
                          >
                            <span className="pe-radio-label">
                              {candidate.name}
                            </span>
                            <span className="pe-radio-note">
                              {formatNote(candidate, source.kind)}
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

/** The paper where the field sits: the Field sheet as it prints, or why nothing does. */
function Stage({
  caption,
  chip,
  pages,
  play,
  reason,
  svg,
}: {
  readonly caption: string;
  readonly chip: boolean;
  readonly pages: string;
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
          {pages ? ` · ${pages}` : ""}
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
        <Check key={play.id} value={play.id}>
          <span className="pe-pick-name">{play.name}</span>
        </Check>
      ))}
    </CheckboxGroup>
  );
}
