/**
 * The Concepts and Formations pages of Playbooks (W-000021), from the
 * Paper kit's boards 57 and 58, and the first load before the shelf is
 * read (board 61). A Concept card shows the Play it is named for; a
 * Formation card shows its men as they stand. Either one opens All Plays
 * narrowed to it.
 */
import {
  playUnits,
  STOCK_PLAYBOOK_ID,
  type Concept,
  type DefensiveCall,
  type Formation,
  type PlayUnit,
} from "@chalk/domain";
import type { PlaySearchProjection, PlaybookSummary } from "@chalk/local-db";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Button, Heading } from "react-aria-components";

import type { ChalkLibrary } from "../../app/editor-runtime";
import { defenseThumbnail } from "../../components/defense-thumbnail";
import {
  FORMATION_THUMBNAIL,
  formationThumbnail,
} from "../../components/formation-thumbnail";
import { ANY, type FilterChoice } from "../../library/filter-chip";
import {
  AXIS_NAMES,
  formationCards,
  groupRank,
  type FormationCard,
} from "../../library/formation-cards";
import {
  countBy,
  personnelChoices,
  playConceptId,
  setChoices,
} from "../../library/play-filters";
import { createThumbnailScheduler } from "../../library/thumbnail-scheduler";
import { playCount } from "./library-counts";
import { FilterPicker, SearchBox, type Option } from "./pb-controls";
import { Icon } from "../kit/icons";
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
    const list = concepts ?? [];
    return list
      .filter(({ playbookId }) => bookName.has(playbookId))
      .filter(({ name }) => !text || name.toLowerCase().includes(text))
      .filter((concept) => unit === ANY || concept.unit === unit)
      .map((concept) => {
        const members = plays.filter(
          (play) => playConceptId(play, list) === concept.id,
        );
        const memberBooks = new Set(
          members.map(({ playbookId }) => playbookId),
        );
        const bookLabel =
          memberBooks.size > 1
            ? `${memberBooks.size} Playbooks`
            : bookName.get([...memberBooks][0] ?? concept.playbookId);
        return {
          concept,
          bookLabel,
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
            {cards.map(({ concept, bookLabel, count, face }) => (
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
                      <span className="pb-card-set">{bookLabel}</span>
                    </span>
                  </span>
                </Button>
              </div>
            ))}
          </div>
          {cards.length === 0 ? (
            (concepts ?? []).length === 0 ? (
              <Empty
                text="Call a Concept on a Play, or save a Play as a variation, and it shows here."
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
            r={shape.man.radius}
            strokeWidth={shape.man.ring}
          />
        ))}
      </svg>
    </span>
  );
}

/** A defensive call's front and secondary, as today's Formations page draws it. */
function CallArt({ call }: { readonly call: DefensiveCall }) {
  const shape = defenseThumbnail(call, false);
  // The card is wide and short, so the picture is cut to the men in it and
  // stands on the card's foot, with the line of scrimmage level across a row.
  const rows = [...shape.line, ...shape.defenders].map(({ y }) => y);
  const reach = shape.man.radius + shape.man.ring;
  const top = Math.min(...rows) - reach;
  const height = Math.max(...rows) + reach - top;
  return (
    <span className="pb-card-thumb pb-set-thumb">
      <svg
        aria-hidden="true"
        preserveAspectRatio="xMidYMax meet"
        viewBox={`0 ${top} 180 ${height}`}
      >
        <line
          className="pb-set-line"
          x1={4}
          x2={176}
          y1={shape.lineOfScrimmage}
          y2={shape.lineOfScrimmage}
        />
        {shape.line.map((dot, index) => (
          <circle
            className="pb-set-man"
            cx={dot.x}
            cy={dot.y}
            key={`line-${index}`}
            r={shape.man.radius}
            strokeWidth={shape.man.ring}
          />
        ))}
        {shape.defenders.map((dot, index) => (
          <circle
            className="pb-set-man"
            cx={dot.x}
            cy={dot.y}
            data-filled="true"
            key={index}
            r={shape.man.radius}
            strokeWidth={shape.man.ring}
          />
        ))}
      </svg>
    </span>
  );
}

const wordOrder = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: "base",
});

/** Choices counted over the cards in view, in word order. */
function counted(
  cards: readonly FormationCard[],
  facet: (card: FormationCard) => string | undefined,
): readonly Option[] {
  return [...countBy(cards, facet).entries()]
    .sort(([left], [right]) => wordOrder.compare(left, right))
    .map(([value, count]) => ({ value, name: value, count }));
}

const all = (options: readonly FilterChoice[]): readonly Option[] => [
  { value: ANY, name: "All" },
  ...options,
];

export function FormationsSection({
  formations,
  calls,
  books,
  plays,
  lead,
  onChoose,
  onStartIn,
}: {
  readonly formations: readonly Formation[];
  /** The defense's calls, each a card beside the sets (W-000030). */
  readonly calls: readonly DefensiveCall[];
  readonly books: readonly PlaybookSummary[];
  readonly plays: readonly PlaySearchProjection[];
  readonly lead?: ReactNode;
  readonly onChoose: (formation: Formation) => void;
  /** A blank Play of the open book in this set, or with this call. */
  readonly onStartIn: (
    pick: { readonly formationId: string } | { readonly callId: string },
  ) => void;
}) {
  const [query, setQuery] = useState("");
  const [unit, setUnit] = useState<typeof ANY | PlayUnit>(ANY);
  const [playbookId, setPlaybookId] = useState(ANY);
  const [group, setGroup] = useState(ANY);
  const [set, setSet] = useState(ANY);
  const [people, setPeople] = useState(ANY);
  const [pkg, setPackage] = useState(ANY);
  const [sort, setSort] = useState<"used" | "name">("used");

  const cards = useMemo(
    () => formationCards({ calls, formations, members: plays }),
    [calls, formations, plays],
  );
  const order = useMemo(
    () => new Map(cards.map((card, index) => [card.id, index])),
    [cards],
  );
  const inUnit = cards.filter((card) => unit === ANY || card.unit === unit);
  const text = query.trim().toLowerCase();
  const shown = inUnit
    .filter(
      (card) =>
        (playbookId === ANY || card.playbookId === playbookId) &&
        (group === ANY || card.group === group) &&
        (set === ANY || card.set === set) &&
        (people === ANY || card.personnel === people) &&
        (pkg === ANY || card.package === pkg) &&
        (!text ||
          `${card.name} ${card.group} ${card.setName} ${card.personnel} ${
            card.package ?? ""
          } ${card.description}`
            .toLowerCase()
            .includes(text)),
    )
    // The catalogue's order breaks a tie, so Right sits before Left.
    .sort((left, right) =>
      sort === "name"
        ? wordOrder.compare(left.name, right.name)
        : right.plays - left.plays ||
          (order.get(left.id) ?? 0) - (order.get(right.id) ?? 0),
    );

  const axis = AXIS_NAMES[unit];
  const groupChoices = [...countBy(inUnit, (card) => card.group).entries()]
    .map(([value, count]) => ({
      value,
      count,
      rank: groupRank(
        inUnit.find((card) => card.group === value) ?? inUnit[0]!,
      ),
    }))
    .sort(
      (left, right) =>
        left.rank - right.rank || wordOrder.compare(left.value, right.value),
    )
    .map(({ value, count }) => ({ value, name: value, count }));
  const setChoiceList: readonly Option[] =
    unit === "defense"
      ? counted(inUnit, (card) => card.set)
      : [
          ...setChoices(
            countBy(
              inUnit.filter((card) => card.unit === "offense"),
              (card) => card.set,
            ),
          ),
          ...(unit === ANY
            ? counted(inUnit, (card) =>
                card.unit === "defense" ? card.set : undefined,
              )
            : []),
        ];
  const bookChoices: readonly Option[] = [
    {
      value: STOCK_PLAYBOOK_ID,
      name: "Shipped with Chalk",
      count: inUnit.filter((card) => card.playbookId === STOCK_PLAYBOOK_ID)
        .length,
    },
    ...books.map((book) => ({
      value: book.id,
      name: book.name,
      count: inUnit.filter((card) => card.playbookId === book.id).length,
    })),
  ];
  const narrowed =
    text !== "" ||
    unit !== ANY ||
    [playbookId, group, set, people, pkg].some((value) => value !== ANY);
  // A front chosen under Defense means nothing under Offense, so the axes
  // open back up when the side of the ball changes.
  const chooseUnit = (next: string) => {
    setUnit(next === "offense" || next === "defense" ? next : ANY);
    setGroup(ANY);
    setSet(ANY);
    setPeople(ANY);
    setPackage(ANY);
  };
  const clear = () => {
    setQuery("");
    setPlaybookId(ANY);
    chooseUnit(ANY);
  };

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
            label="Unit"
            onChange={chooseUnit}
            options={UNIT_OPTIONS}
            value={unit}
          />
          <FilterPicker
            label="Playbook"
            onChange={setPlaybookId}
            options={all(bookChoices)}
            value={playbookId}
          />
          <FilterPicker
            label={axis.group}
            onChange={setGroup}
            options={all(groupChoices)}
            value={group}
          />
          <FilterPicker
            label={axis.set}
            onChange={setSet}
            options={all(setChoiceList)}
            value={set}
          />
          <FilterPicker
            label="Personnel"
            onChange={setPeople}
            options={all(
              personnelChoices(countBy(inUnit, (card) => card.personnel)),
            )}
            value={people}
          />
          {unit === "defense" ? null : (
            <FilterPicker
              label="Package"
              onChange={setPackage}
              options={all(counted(inUnit, (card) => card.package))}
              value={pkg}
            />
          )}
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
      {narrowed ? (
        <div className="pb-count-line">
          <span className="pb-count" role="status">
            {`${shown.length} of ${cards.length} formations`}
          </span>
          <Button className="pb-button" data-kind="quiet" onPress={clear}>
            Clear
          </Button>
        </div>
      ) : null}
      <div className="pb-scroll" data-count={shown.length} data-sets="true">
        <div className="pb-cards">
          {shown.map((card) => {
            const art = card.formation ? (
              <SetArt formation={card.formation} />
            ) : card.call ? (
              <CallArt call={card.call} />
            ) : null;
            const info = (
              <span className="pb-card-info">
                <span className="pb-card-line">
                  <strong className="pb-card-name">{card.name}</strong>
                  <span className="pb-pill" data-unit={card.unit}>
                    {card.group}
                  </span>
                </span>
                <span className="pb-card-line pb-card-meta">
                  <span className="pb-card-set">
                    {card.unit === "defense"
                      ? `${card.setName} · ${card.personnel}`
                      : `${personnel(card.personnel)} · ${card.package ?? ""}`}
                  </span>
                  {card.unit === "offense" ? (
                    <span className="pb-card-count">
                      {playCount(card.plays)}
                    </span>
                  ) : null}
                </span>
              </span>
            );
            const formation = card.formation;
            return (
              <div
                className="pb-card"
                data-formation-id={card.id}
                data-unit={card.unit}
                key={card.id}
              >
                {formation ? (
                  <Button
                    className="pb-card-open"
                    onPress={() => onChoose(formation)}
                  >
                    {art}
                    {info}
                  </Button>
                ) : (
                  <div className="pb-card-open">
                    {art}
                    {info}
                  </div>
                )}
                <Button
                  aria-label={`Start a play in ${card.name}`}
                  className="pb-card-more pb-card-start"
                  onPress={() =>
                    onStartIn(
                      card.call
                        ? { callId: card.id }
                        : { formationId: card.id },
                    )
                  }
                >
                  <Icon name="plus" />
                </Button>
              </div>
            );
          })}
        </div>
        {shown.length === 0 ? (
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
