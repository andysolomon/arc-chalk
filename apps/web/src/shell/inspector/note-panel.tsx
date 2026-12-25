/**
 * A note on the field, in the new shell (ADR 0106): what it says, then what
 * it means, which sets its whole look. Its size, box and color fold under one
 * row, for the note a Coach wants to look different from the rest. The three
 * dots hold whose card it belongs to, and Delete.
 */
import {
  labelRolePresets,
  labelSizeChoices,
  type LabelRole,
  type TextLabel,
} from "@chalk/domain";
import { useState } from "react";

import { useFocusWhenAsked } from "../../components/ask-to-type";
import {
  labelBoxChoices,
  labelColorChoices,
} from "../../components/inspector-choices";
import type { NotePanelProps } from "../chrome";
import { AddRow, SegmentedControl } from "../kit/controls";
import {
  ActionRow,
  CallGrid,
  More,
  NextPanel,
  PanelHead,
  Section,
  Swatches,
  TextWell,
} from "./panel-parts";

const meanings = (Object.keys(labelRolePresets) as readonly LabelRole[]).map(
  (role) => ({ key: role, name: labelRolePresets[role].name }),
);
const units: readonly {
  readonly unit: NonNullable<TextLabel["unit"]>;
  readonly name: string;
}[] = [
  { unit: "offense", name: "Offense" },
  { unit: "defense", name: "Defense" },
];

export function NotePanel({
  backLabel,
  label,
  onAppearance,
  onDelete,
  onDeselect,
  onRole,
  onText,
  onTextCommitted,
  text,
}: NotePanelProps) {
  // Folded for each note picked, as a man's rows are.
  const [lookOf, setLookOf] = useState<string>();
  const boxed = label.box !== "none";
  // A note just placed says "5 Yds" until the Coach types over it, so its
  // text is selected for him: one gesture from the field to the note.
  const textField = useFocusWhenAsked("note-text", {
    id: label.id,
    select: true,
  });
  return (
    <NextPanel label="Text panel">
      <Section label="Text">
        <PanelHead backLabel={backLabel} name="Text" onBack={onDeselect}>
          <More name={text.trim() || "this note"}>
            {(close) => (
              <>
                <span aria-hidden="true" className="next-field-label">
                  Belongs to
                </span>
                <SegmentedControl
                  label="Belongs to"
                  onChange={(name) => {
                    const picked = units.find((each) => each.name === name);
                    if (picked) onAppearance({ unit: picked.unit });
                  }}
                  options={units.map(({ name }) => name)}
                  value={label.unit === "defense" ? "Defense" : "Offense"}
                />
                <div className="next-more-acts">
                  <ActionRow
                    onPress={() => {
                      close();
                      onDelete();
                    }}
                    tone="danger"
                  >
                    Delete
                  </ActionRow>
                </div>
              </>
            )}
          </More>
        </PanelHead>
        <div className="next-well-row">
          <TextWell
            inputRef={textField}
            label="Label text"
            onChange={onText}
            onCommit={onTextCommitted}
            value={text}
          />
        </div>
      </Section>
      <Section title="Meaning">
        <CallGrid
          calls={meanings}
          label="Meaning"
          onApply={(role) => onRole(role as LabelRole)}
          running={new Set(label.role === undefined ? [] : [label.role])}
        />
      </Section>
      <AddRow
        isExpanded={lookOf === label.id}
        onExpandedChange={(open) => setLookOf(open ? label.id : undefined)}
        title="Size, box and color"
      >
        <span aria-hidden="true" className="next-field-label">
          Size
        </span>
        <SegmentedControl
          label="Size"
          onChange={(name) => {
            const picked = labelSizeChoices.find((each) => each.name === name);
            if (picked) onAppearance({ size: picked.size });
          }}
          options={labelSizeChoices.map(({ name }) => name)}
          value={
            labelSizeChoices.find(({ size }) => size === label.size)?.name ?? ""
          }
        />
        <span aria-hidden="true" className="next-field-label">
          Box
        </span>
        <SegmentedControl
          label="Box"
          onChange={(name) => {
            const picked = labelBoxChoices.find((each) => each.name === name);
            if (picked) onAppearance({ box: picked.box });
          }}
          options={labelBoxChoices.map(({ name }) => name)}
          value={
            labelBoxChoices.find(({ box }) => box === label.box)?.name ?? ""
          }
        />
        {/* A boxed note's color is its box. A plain one's is its text. */}
        <span aria-hidden="true" className="next-field-label">
          {boxed ? "Box color" : "Text color"}
        </span>
        <Swatches
          colors={labelColorChoices}
          label={boxed ? "Box color" : "Text color"}
          onPick={(color) =>
            onAppearance(boxed ? { boxColor: color } : { color })
          }
          value={boxed ? label.boxColor : label.color}
        />
      </AddRow>
    </NextPanel>
  );
}
