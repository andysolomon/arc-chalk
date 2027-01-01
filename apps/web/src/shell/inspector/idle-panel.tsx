/**
 * The panel with nobody picked (ADR 0108): what is left to do on the Play.
 * The unit's calls are at the top. On offense the men with no job come next,
 * and the ones who have one fold under a row. On defense the men stand where
 * their jobs are, deep to rush, so a zone nobody plays is a hole in the
 * picture.
 */
import type { CSSProperties, ReactNode } from "react";
import { Heading } from "react-aria-components";

import {
  defenseMap,
  type JobBand,
  type Roster,
  type RosterRow,
} from "../../components/assignments-roster";
import type { IdleCall, IdlePanelProps } from "../chrome";
import { AddRow } from "../kit/controls";
import { Icon } from "../kit/icons";
import { ActionRow, NextPanel } from "./panel-parts";

/** The row the men with a job fold under, by the name this device keeps it by. */
const MEN_WITH_JOBS = "roster";

type OnPick = IdlePanelProps["onSelectPlayer"];

const wordsFor = (row: RosterRow): string => row.summary ?? row.nothingYet;

export function IdlePanel({
  adjustments,
  calls,
  document,
  onPickSet,
  onSelectPlayer,
  onToggle,
  open,
  protection,
  roster,
  scopeBadge,
  shadowCalls,
}: IdlePanelProps) {
  const isDefense = document.unit === "defense";
  const shadow = shadowCalls ? (
    <div aria-label="Shadow defense" className="next-band" role="group">
      <span aria-hidden="true" className="next-field-label">
        Shadow defense
      </span>
      <UnitCalls calls={shadowCalls} />
    </div>
  ) : null;
  if (roster.total === 0) {
    return (
      <NextPanel label="Assignments">
        <Heading className="next-to-do" level={2}>
          Nobody on the field yet
        </Heading>
        <ActionRow
          keys={isDefense ? "⇧⌘D" : "⇧⌘F"}
          onPress={onPickSet}
          tone="primary"
        >
          {isDefense ? "Pick a defense" : "Pick a formation"}
        </ActionRow>
        {protection}
        {shadow}
        {adjustments}
      </NextPanel>
    );
  }
  const left = roster.total - roster.assigned;
  const bands = isDefense ? defenseMap(document, roster) : [];
  const men = isDefense ? (
    <Defense bands={bands} onSelectPlayer={onSelectPlayer} roster={roster} />
  ) : (
    <Offense
      isOpen={open[MEN_WITH_JOBS] ?? false}
      onSelectPlayer={onSelectPlayer}
      onToggle={() => onToggle(MEN_WITH_JOBS)}
      roster={roster}
    />
  );
  const holes = bands
    .flatMap(({ spots }) => spots)
    .filter(({ open: zone }) => zone !== undefined).length;
  return (
    <NextPanel label="Assignments">
      {holes > 0 ? (
        <p className="next-warning" role="status">
          <Icon name="warn" />
          {holes === 1 ? "1 zone is open" : `${holes} zones are open`}
        </p>
      ) : null}
      <UnitCalls calls={calls} />
      <div className="next-to-do-row">
        <Heading className="next-to-do" level={2}>
          {left === 0
            ? `All ${roster.total} have a job`
            : `${left} of ${roster.total} ${left === 1 ? "needs" : "need"} a job`}
        </Heading>
        {scopeBadge ? (
          <span className="next-head-aside">{scopeBadge}</span>
        ) : null}
      </div>
      {men}
      {protection}
      {shadow}
      {adjustments}
    </NextPanel>
  );
}

/** The calls the whole unit is given, each opening the calls of its kind. */
export function UnitCalls({ calls }: { readonly calls: readonly IdleCall[] }) {
  return (
    <div className="next-unit-calls">
      {calls.map(({ current, id, isDisabled, label, onOpen, title }) => (
        <button
          className="next-unit-call"
          data-unit-call={id}
          disabled={isDisabled}
          key={id}
          onClick={onOpen}
          title={title}
          type="button"
        >
          <span className="next-unit-call-kind">{label}</span>{" "}
          <span
            className="next-unit-call-name"
            data-none={current === undefined || undefined}
          >
            {current ?? "None yet"}
          </span>
          <Icon name="chevronDown" />
        </button>
      ))}
    </div>
  );
}

/** A man to pick, as a row, a mark or a tile. His whole job is his name. */
function ManButton({
  children,
  className,
  onPick,
  row,
}: {
  readonly children: ReactNode;
  readonly className: string;
  readonly onPick: OnPick;
  readonly row: RosterRow;
}) {
  return (
    <button
      aria-label={`${row.mark}: ${wordsFor(row)}${row.textOnly ? " · text only" : ""} — ${row.role}`}
      className={className}
      data-roster-player={row.player.id}
      onClick={() => onPick(row.player.id)}
      title={`${row.role || "Player"} — open his assignments`}
      type="button"
    >
      {children}
    </button>
  );
}

/** His letter in a ring, which is dashed while he has nothing to do. */
function Mark({ row }: { readonly row: RosterRow }) {
  return (
    <span
      aria-hidden="true"
      className="next-mark"
      data-long={row.mark.length > 1 || undefined}
      data-none={row.summary === undefined || undefined}
    >
      {row.mark}
    </span>
  );
}

/** Several men in one row, each a letter to press. */
function Marks({
  children,
  onPick,
  rows,
}: {
  readonly children?: ReactNode;
  readonly onPick: OnPick;
  readonly rows: readonly RosterRow[];
}) {
  return (
    <div className="next-marks">
      {rows.map((row) => (
        <ManButton
          className="next-mark-button"
          key={row.player.id}
          onPick={onPick}
          row={row}
        >
          <Mark row={row} />
        </ManButton>
      ))}
      {children}
    </div>
  );
}

/** One man and his job, or what he plays while he has none. */
function ManRow({
  onPick,
  row,
}: {
  readonly onPick: OnPick;
  readonly row: RosterRow;
}) {
  return (
    <ManButton className="next-man-row" onPick={onPick} row={row}>
      <Mark row={row} />
      <span className="next-man-job">{row.summary ?? row.role}</span>
      {row.summary === undefined ? null : (
        <span className="next-man-role">
          {/* Words with nothing drawn under them are his to keep, and are
              not a route (issue #153). */}
          {row.textOnly ? "text only" : row.role}
        </span>
      )}
      <Icon name="next" />
    </ManButton>
  );
}

/** The linemen with each job, in roster order: a call gives all five one. */
function byJob(
  rows: readonly RosterRow[],
): readonly (readonly [RosterRow, ...RosterRow[]])[] {
  const jobs = new Map<string, [RosterRow, ...RosterRow[]]>();
  for (const row of rows) {
    const same = jobs.get(wordsFor(row));
    if (same) same.push(row);
    else jobs.set(wordsFor(row), [row]);
  }
  return [...jobs.values()];
}

function Offense({
  isOpen,
  onSelectPlayer,
  onToggle,
  roster,
}: {
  readonly isOpen: boolean;
  readonly onSelectPlayer: OnPick;
  readonly onToggle: () => void;
  readonly roster: Roster;
}) {
  const isOnLine = ({ group }: RosterRow) => group === "line";
  const left = roster.rows.filter(({ summary }) => summary === undefined);
  const done = roster.rows.filter(({ summary }) => summary !== undefined);
  const line = left.filter(isOnLine);
  const jobs = (
    <div className="next-men">
      {done
        .filter((row) => !isOnLine(row))
        .map((row) => (
          <ManRow key={row.player.id} onPick={onSelectPlayer} row={row} />
        ))}
      {byJob(done.filter(isOnLine)).map((rows) =>
        rows.length === 1 ? (
          <ManRow
            key={rows[0].player.id}
            onPick={onSelectPlayer}
            row={rows[0]}
          />
        ) : (
          <Marks key={rows[0].player.id} onPick={onSelectPlayer} rows={rows}>
            <span aria-hidden="true" className="next-marks-job">
              {rows[0].summary}
            </span>
          </Marks>
        ),
      )}
    </div>
  );
  return (
    <>
      {left.length > 0 ? (
        <div className="next-men">
          {left
            .filter((row) => !isOnLine(row))
            .map((row) => (
              <ManRow key={row.player.id} onPick={onSelectPlayer} row={row} />
            ))}
          {line.length > 0 ? (
            <Marks onPick={onSelectPlayer} rows={line} />
          ) : null}
        </div>
      ) : null}
      {done.length === 0 ? null : left.length === 0 ? (
        jobs
      ) : (
        <AddRow
          isExpanded={isOpen}
          onExpandedChange={onToggle}
          summary={done.map(({ mark }) => mark).join(" · ")}
          title={done.length === 1 ? "1 has one" : `${done.length} have one`}
        >
          {jobs}
        </AddRow>
      )}
    </>
  );
}

/** One line of up to five, and two even lines of more. */
const acrossFor = (spots: number): number =>
  spots <= 5 ? spots : Math.ceil(spots / 2);

function Defense({
  bands,
  onSelectPlayer,
  roster,
}: Pick<IdlePanelProps, "onSelectPlayer" | "roster"> & {
  readonly bands: readonly JobBand[];
}) {
  const left = roster.groups
    .map(({ id, name, rows }) => ({
      id,
      name,
      rows: rows.filter(({ summary }) => summary === undefined),
    }))
    .filter(({ rows }) => rows.length > 0);
  return (
    <>
      {left.map(({ id, name, rows }) => (
        <div className="next-band" key={id}>
          <span aria-hidden="true" className="next-field-label">
            {name}
          </span>
          <Marks onPick={onSelectPlayer} rows={rows} />
        </div>
      ))}
      {bands.map(({ id, name, spots }) => (
        <div
          aria-label={name}
          className="next-band"
          data-band={id}
          key={id}
          role="group"
        >
          <span aria-hidden="true" className="next-field-label">
            {name}
          </span>
          {id === "words" ? (
            <div className="next-men">
              {spots.map(({ row }) =>
                row ? (
                  <ManRow
                    key={row.player.id}
                    onPick={onSelectPlayer}
                    row={row}
                  />
                ) : null,
              )}
            </div>
          ) : (
            <div
              className="next-spots"
              style={{ "--spots": acrossFor(spots.length) } as CSSProperties}
            >
              {spots.map(({ job, open: zone, row }) =>
                row ? (
                  <ManButton
                    className="next-spot"
                    key={row.player.id}
                    onPick={onSelectPlayer}
                    row={row}
                  >
                    <Mark row={row} />
                    <span>{job}</span>
                  </ManButton>
                ) : (
                  <span
                    aria-label={`Open: ${zone}`}
                    className="next-spot"
                    data-open
                    key={zone}
                    role="img"
                  >
                    <Icon name="warn" />
                    <span>{job}</span>
                  </span>
                ),
              )}
            </div>
          )}
        </div>
      ))}
    </>
  );
}
