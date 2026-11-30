/**
 * The Concepts and Formations pages of Playbooks (W-000021), from the
 * Paper kit's boards 57 and 58, and the first load before the shelf is
 * read (board 61). A Concept card shows the Play it is named for; a
 * Formation card shows its men as they stand. Either one opens All Plays
 * narrowed to it.
 */
import {
  formationGroupOf,
  playUnits,
  type Concept,
  type Formation,
} from "@chalk/domain";
import type { PlaySearchProjection, PlaybookSummary } from "@chalk/local-db";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Button, Heading } from "react-aria-components";

import type { ChalkLibrary } from "../../app/editor-runtime";
import {
  FORMATION_THUMBNAIL,
  formationThumbnail,
} from "../../components/formation-thumbnail";
import { ANY } from "../../library/filter-chip";
import { createThumbnailScheduler } from "../../library/thumbnail-scheduler";
import { playCount } from "./library-counts";
import { FilterPicker, SearchBox, type Option } from "./pb-controls";
import { Thumbnail, type PageLayout } from "./play-grid";

const UNIT_OPTIONS: readonly Option[] = [
  { value: ANY, name: "All" },
  ...playUnits.map(({ id, name }) => ({ value: id, name })),
];

/** A Concept's card art: the Play named for it, or else the latest one. */
function faceOf(
  concept: Concept,
  plays: readonly PlaySearchProjection[],
): PlaySearchProjection | undefined {
  return (
    plays.find(({ name }) => name === concept.name) ??
    [...plays].sort((left, right) => right.updatedAtMs - left.updatedAtMs)[0]
  );
}

function Empty({
  title,
  text,
}: {
  readonly title: string;
  readonly text: string;
}) {
  return (
    <div className="pb-empty" role="status">
      <Heading className="pb-empty-title" level={2}>
        {title}
      </Heading>
      <span className="pb-empty-text">{text}</span>
    </div>
  );
}

export function ConceptsSection({
  concepts,
  plays,
  books,
  library,
  lead,
  onChoose,
}: {
  /** Every shelved book's Concepts, or nothing yet while they are read. */
  readonly concepts: readonly Concept[] | undefined;
  readonly plays: readonly PlaySearchProjection[];
  readonly books: readonly PlaybookSummary[];
  readonly library: ChalkLibrary;
  /** What starts the tools row: the library button on a phone. */
  readonly lead?: ReactNode;
  readonly onChoose: (concept: Concept) => void;
}) {
  const [query, setQuery] = useState("");
  const [unit, setUnit] = useState(ANY);
  const [sort, setSort] = useState<"recent" | "name">("recent");
  const thumbnails = useMemo(
    () => createThumbnailScheduler(library),
    [library],
  );
  useEffect(() => () => thumbnails.dispose(), [thumbnails]);

  const bookName = useMemo(
    () => new Map(books.map(({ id, name }) => [id, name])),
    [books],
  );
  const cards = useMemo(() => {
    const text = query.trim().toLowerCase();
    return (concepts ?? [])
      .filter(({ playbookId }) => bookName.has(playbookId))
      .filter(({ name }) => !text || name.toLowerCase().includes(text))
      .filter((concept) => unit === ANY || concept.unit === unit)
      .map((concept) => {
        const members = plays.filter(
          ({ conceptId }) => conceptId === concept.id,
        );
        return {
          concept,
          count: members.length,
          face: faceOf(concept, members),
          latest: Math.max(0, ...members.map(({ updatedAtMs }) => updatedAtMs)),
        };
      })
      .sort((left, right) =>
        sort === "name"
          ? left.concept.name.localeCompare(right.concept.name)
          : right.latest - left.latest ||
            left.concept.name.localeCompare(right.concept.name),
      );
  }, [bookName, concepts, plays, query, sort, unit]);

  return (
    <>
      <div className="pb-tools">
        {lead}
        <SearchBox
          label="Search concepts"
          onChange={setQuery}
          placeholder="Search concepts…"
          value={query}
        />
        <div aria-label="Filter concepts" className="pb-filters" role="group">
          <FilterPicker
            label="Unit"
            onChange={setUnit}
            options={UNIT_OPTIONS}
            value={unit}
          />
          <FilterPicker
            label="Sort"
            onChange={(next) => setSort(next === "name" ? "name" : "recent")}
            options={[
              { value: "recent", name: "Recent" },
              { value: "name", name: "Name" },
            ]}
            value={sort}
          />
        </div>
      </div>
      {concepts === undefined ? (
        <CardBones label="Reading Concepts" />
      ) : (
        <div className="pb-scroll" data-count={cards.length}>
          <div className="pb-cards">
            {cards.map(({ concept, count, face }) => (
              <div
                className="pb-card"
                data-concept-id={concept.id}
                key={concept.id}
              >
                <Button
                  className="pb-card-open"
                  onPress={() => onChoose(concept)}
                >
                  {face ? (
                    <Thumbnail play={face} urlFor={thumbnails.urlFor} />
                  ) : (
                    <span className="pb-card-thumb" />
                  )}
                  <span className="pb-card-info">
                    <span className="pb-card-line">
                      <strong className="pb-card-name">{concept.name}</strong>
                      <span className="pb-pill" data-unit={concept.unit}>
                        {concept.unit === "defense" ? "Defense" : "Offense"}
                      </span>
                    </span>
                    <span className="pb-card-line pb-card-meta">
                      <span>{playCount(count)}</span>
                      <span className="pb-card-set">
                        {bookName.get(concept.playbookId)}
                      </span>
                    </span>
                  </span>
                </Button>
              </div>
            ))}
          </div>
          {cards.length === 0 ? (
            (concepts ?? []).length === 0 ? (
              <Empty
                text="Save a Play as a variant and its Concept shows here."
                title="No Concepts yet"
              />
            ) : (
              <Empty
                text="Nothing in Concepts matches."
                title="No Concepts match"
              />
            )
          ) : null}
        </div>
      )}
    </>
  );
}

/** Two digits are backs and tight ends: "11 personnel". A name stays a name. */
function personnel(label: string | undefined): string {
  if (!label) return "";
  return /^\d\d$/.test(label) ? `${label} personnel` : label;
}

/** A set's men as they stand, as the formation thumbnail draws them. */
function SetArt({ formation }: { readonly formation: Formation }) {
  const shape = formationThumbnail(formation);
  return (
    <span className="pb-card-thumb pb-set-thumb">
      <svg
        aria-hidden="true"
        preserveAspectRatio="xMidYMid meet"
        viewBox={`0 0 ${FORMATION_THUMBNAIL.width} ${FORMATION_THUMBNAIL.height}`}
      >
        <line
          className="pb-set-line"
          x1={4}
          x2={FORMATION_THUMBNAIL.width - 4}
          y1={shape.lineOfScrimmage}
          y2={shape.lineOfScrimmage}
        />
        {shape.dots.map((dot, index) => (
          <circle
            className="pb-set-man"
            cx={dot.x}
            cy={dot.y}
            data-filled={dot.filled ? "true" : undefined}
            key={index}
            r={3.4}
          />
        ))}
      </svg>
    </span>
  );
}

export function FormationsSection({
  formations,
  plays,
  lead,
  onChoose,
}: {
  readonly formations: readonly Formation[];
  readonly plays: readonly PlaySearchProjection[];
  readonly lead?: ReactNode;
  readonly onChoose: (formation: Formation) => void;
}) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState(ANY);
  const [sort, setSort] = useState<"used" | "name">("used");

  const uses = useMemo(() => {
    const counts = new Map<string, number>();
    for (const { formationId } of plays) {
      if (formationId)
        counts.set(formationId, (counts.get(formationId) ?? 0) + 1);
    }
    return counts;
  }, [plays]);
  const groups: readonly Option[] = useMemo(
    () => [
      { value: ANY, name: "Any" },
      ...[...new Set(formations.map(formationGroupOf))].map((name) => ({
        value: name,
        name,
      })),
    ],
    [formations],
  );
  const cards = useMemo(() => {
    const text = query.trim().toLowerCase();
    // The catalogue's order breaks a tie, so Right sits before Left.
    return formations
      .map((formation, order) => ({
        formation,
        order,
        count: uses.get(formation.id) ?? 0,
      }))
      .filter(
        ({ formation }) => !text || formation.name.toLowerCase().includes(text),
      )
      .filter(
        ({ formation }) =>
          group === ANY || formationGroupOf(formation) === group,
      )
      .sort((left, right) =>
        sort === "name"
          ? left.formation.name.localeCompare(right.formation.name)
          : right.count - left.count || left.order - right.order,
      );
  }, [formations, group, query, sort, uses]);

  return (
    <>
      <div className="pb-tools">
        {lead}
        <SearchBox
          label="Search formations"
          onChange={setQuery}
          placeholder="Search formations…"
          value={query}
        />
        <div aria-label="Filter formations" className="pb-filters" role="group">
          <FilterPicker
            label="Formation"
            onChange={setGroup}
            options={groups}
            value={group}
          />
          <FilterPicker
            label="Sort"
            onChange={(next) => setSort(next === "name" ? "name" : "used")}
            options={[
              { value: "used", name: "Most used" },
              { value: "name", name: "Name" },
            ]}
            value={sort}
          />
        </div>
      </div>
      <div className="pb-scroll" data-count={cards.length} data-sets="true">
        <div className="pb-cards">
          {cards.map(({ formation, count }) => (
            <div
              className="pb-card"
              data-formation-id={formation.id}
              key={formation.id}
            >
              <Button
                className="pb-card-open"
                onPress={() => onChoose(formation)}
              >
                <SetArt formation={formation} />
                <span className="pb-card-info">
                  <span className="pb-card-line">
                    <strong className="pb-card-name">{formation.name}</strong>
                    <span className="pb-pill" data-unit={formation.unit}>
                      {formationGroupOf(formation)}
                    </span>
                  </span>
                  <span className="pb-card-line pb-card-meta">
                    <span className="pb-card-set">
                      {personnel(formation.personnelLabel)}
                    </span>
                    <span>{playCount(count)}</span>
                  </span>
                </span>
              </Button>
            </div>
          ))}
        </div>
        {cards.length === 0 ? (
          <Empty
            text="Nothing in Formations matches."
            title="No Formations match"
          />
        ) : null}
      </div>
    </>
  );
}

/** Cards with bars where the words will be, before there is anything to show. */
export function CardBones({
  label,
  layout,
}: {
  readonly label: string;
  readonly layout?: PageLayout;
}) {
  const count = layout === "phone" ? 3 : layout === "tablet" ? 6 : 9;
  return (
    <div className="pb-scroll" data-loading="true">
      <span className="pb-sr" role="status">
        {label}
      </span>
      <div aria-hidden="true" className="pb-cards">
        {Array.from({ length: count }, (_, index) => (
          <div className="pb-card pb-bone-card" key={index}>
            <span className="pb-card-thumb" />
            <span className="pb-card-info">
              <span className="pb-card-line">
                <span className="pb-bone" data-size="name" />
                <span className="pb-bone" data-size="pill" />
              </span>
              <span className="pb-card-line">
                <span className="pb-bone" data-size="set" />
                <span className="pb-bone" data-size="when" />
              </span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
