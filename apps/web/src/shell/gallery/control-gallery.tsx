/**
 * The control gallery (#280, W-000010), behind the new shell's flag as
 * `?shell=next&gallery=controls`. It draws board 01 of the Paper kit in
 * both themes with the new shell's own controls: the palettes, the type
 * scale, the radii, and each control at 28 px and 44 px. Under it, the tab
 * bar, the tool rail and a panel take the device's density.
 */
import { useState, type ReactNode } from "react";

import {
  AddRow,
  Control,
  ControlToggle,
  Panel,
  PanelSection,
  Picker,
  ScrubNumber,
  SegmentedControl,
  TabBar,
  TabBarPages,
  Tile,
  ToolRail,
  type TabSpec,
  type ToolId,
} from "../kit/controls";
import { Icon } from "../kit/icons";

import "../kit/tokens.css";
import "../kit/controls.css";
import "./control-gallery.css";

type Theme = "dark" | "light";
type Density = "pointer" | "touch";

const SWATCHES = [
  ["Desk", "--color-desk"],
  ["Chrome", "--color-chrome"],
  ["Well", "--color-well"],
  ["Active", "--color-active"],
  ["Accent", "--color-accent"],
  ["Offense", "--color-unit-offense"],
  ["Defense", "--color-unit-defense"],
  ["Ready", "--color-status-ready"],
] as const;

const CONCEPTS = ["Stick", "Mesh", "Smash", "Flood"];
const READS = ["#1", "#2", "#3", "#4"];

const OPEN_TABS: readonly TabSpec[] = [
  { id: "mesh", name: "Mesh Rail", unit: "offense" },
  { id: "cover3", name: "4-3 Cover 3 Sky", unit: "defense" },
];

function Card({
  title,
  density,
  children,
}: {
  readonly title: string;
  readonly density?: Density;
  readonly children: ReactNode;
}) {
  return (
    <section aria-label={title} className="gallery-card" data-density={density}>
      <h3 className="gallery-card-title">{title}</h3>
      {children}
    </section>
  );
}

/** A swatch prints the value its column's theme gives the token. */
function Swatch({
  name,
  token,
}: {
  readonly name: string;
  readonly token: string;
}) {
  return (
    <div className="gallery-swatch">
      <div className="gallery-chip" style={{ background: `var(${token})` }} />
      <span className="gallery-swatch-name">{name}</span>
      <code
        className="gallery-mono"
        ref={(code) => {
          if (code) {
            code.textContent = getComputedStyle(code)
              .getPropertyValue(token)
              .trim();
          }
        }}
      />
    </div>
  );
}

function TimingWells() {
  const [depth, setDepth] = useState(6);
  const [delay, setDelay] = useState(0);
  return (
    <div className="kit-section-row">
      <ScrubNumber
        label="Depth"
        maxValue={100}
        minValue={0}
        onChange={setDepth}
        prefix="D"
        unit="yd"
        value={depth}
      />
      <ScrubNumber
        fractionDigits={1}
        label="Delay"
        maxValue={10}
        minValue={0}
        onChange={setDelay}
        prefix="T"
        step={0.1}
        unit="s"
        value={delay}
      />
    </div>
  );
}

function MouseCard() {
  const [mode, setMode] = useState("Play");
  const [concept, setConcept] = useState("Stick");
  const [drawing, setDrawing] = useState(true);
  return (
    <Card density="pointer" title="Under a mouse: 28 px">
      <SegmentedControl
        label="Sidebar"
        onChange={setMode}
        options={["Play", "Field"]}
        value={mode}
      />
      <TimingWells />
      <Picker
        label="Concept"
        onChange={setConcept}
        options={CONCEPTS}
        value={concept}
      />
      <ControlToggle isSelected={drawing} keys="R" onChange={setDrawing}>
        Draw route
      </ControlToggle>
      <Control keys="⇧.">Minimize UI to rail</Control>
      <p className="gallery-note">
        Active items carry an edge that reaches 3 : 1. Keyboard focus is a 2 px
        blue ring outside a 2 px gap.
      </p>
    </Card>
  );
}

function FingerCard() {
  const [mode, setMode] = useState("Play");
  const [drawing, setDrawing] = useState(true);
  return (
    <Card density="touch" title="Under a finger: 44 px">
      <SegmentedControl
        label="Sidebar"
        onChange={setMode}
        options={["Play", "Field"]}
        value={mode}
      />
      <TimingWells />
      <ControlToggle isSelected={drawing} onChange={setDrawing}>
        Draw route
      </ControlToggle>
    </Card>
  );
}

function AddRows() {
  const [read, setRead] = useState("#1");
  const [alternate, setAlternate] = useState("vs Zone");
  return (
    <Panel title="Rows that open with +">
      <AddRow title="Alternate route">
        <SegmentedControl
          label="Alternate route"
          onChange={setAlternate}
          options={["vs Zone", "vs Man"]}
          value={alternate}
        />
      </AddRow>
      <AddRow defaultExpanded title="Read progression">
        <SegmentedControl
          label="Read"
          onChange={setRead}
          options={READS}
          value={read}
        />
      </AddRow>
    </Panel>
  );
}

function TypeLine({
  sample,
  name,
  className,
}: {
  readonly sample: string;
  readonly name: string;
  readonly className: string;
}) {
  return (
    <div className="gallery-type">
      <span className={className}>{sample}</span>
      <span className="gallery-mono">{name}</span>
    </div>
  );
}

function ScaleCard() {
  return (
    <Card title="Scale">
      <TypeLine
        className="gallery-type-lg"
        name="15 lg · titles"
        sample="Varsity Offense"
      />
      <TypeLine
        className="gallery-type-md"
        name="13 md · names"
        sample="Stick — Thunder"
      />
      <TypeLine
        className="gallery-type-sm"
        name="12 sm · body"
        sample="Y · Stick · 6 yd"
      />
      <TypeLine
        className="gallery-type-xs"
        name="11 xs · hints"
        sample="⇧⌘F · 100% · 0.0s"
      />
      <div className="gallery-divider" />
      <div className="gallery-radii">
        {(
          [
            ["control", "6 control"],
            ["panel", "8 panel"],
            ["pill", "pill"],
          ] as const
        ).map(([radius, name]) => (
          <div className="gallery-radius" key={radius}>
            <div
              className="gallery-radius-sample"
              style={{ borderRadius: `var(--radius-${radius})` }}
            />
            <span className="gallery-mono">{name}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}

/** The tab bar, the tool rail and a panel, at the device's own density. */
function DeviceCard() {
  const [page, setPage] = useState("mesh");
  const [tool, setTool] = useState<ToolId>("select");
  return (
    <Card title="On this device: the tab bar, the tool rail and a panel">
      <div className="gallery-frame">
        <TabBar>
          <Tile icon="menu" label="App menu" />
          <TabBarPages
            label="Pages"
            onChange={setPage}
            pages={["Playbooks", "Game Plans"]}
            tabs={OPEN_TABS}
            value={page}
          />
          <Tile icon="plus" label="New Play" />
          <span className="gallery-spacer" />
          <span className="kit-save" data-status="saved" role="status">
            <Icon name="check" />
            <span className="kit-save-words">Saved</span>
          </span>
        </TabBar>
        <div className="gallery-frame-body">
          <ToolRail onToolChange={setTool} tool={tool} />
          <div className="gallery-field" />
          <div className="gallery-inspector">
            <PanelSection aside="Y · Stick" title="Timing and depth">
              <TimingWells />
              <Control keys="C">Add choice branch</Control>
            </PanelSection>
          </div>
        </div>
      </div>
    </Card>
  );
}

function ThemeColumn({
  theme,
  name,
}: {
  readonly theme: Theme;
  readonly name: string;
}) {
  return (
    <section
      aria-labelledby={`gallery-${theme}`}
      className="gallery-column"
      data-theme={theme}
    >
      <div className="gallery-head">
        <div className="gallery-title">
          <h2 id={`gallery-${theme}`}>Chalk · Paper chrome ({name})</h2>
          <p>Four text sizes, three radii, two control heights</p>
        </div>
        <span className="gallery-pill">{name}</span>
      </div>
      <Card title="Grounds and accents">
        <div className="gallery-swatches">
          {SWATCHES.map(([swatch, token]) => (
            <Swatch key={token} name={swatch} token={token} />
          ))}
        </div>
      </Card>
      <div className="gallery-row">
        <MouseCard />
        <FingerCard />
      </div>
      <div className="gallery-row">
        <AddRows />
        <ScaleCard />
      </div>
      <DeviceCard />
    </section>
  );
}

export default function ControlGallery() {
  return (
    <main className="gallery">
      <h1 className="gallery-hidden">Controls</h1>
      <div className="gallery-columns">
        <ThemeColumn name="Dark" theme="dark" />
        <div aria-hidden="true" className="gallery-rule" data-theme="dark" />
        <ThemeColumn name="Light" theme="light" />
      </div>
    </main>
  );
}
