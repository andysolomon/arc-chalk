/**
 * One entry in the catalogue the inspector offers (issue #64): concepts,
 * line calls and protections on offense, the defense's unit calls on defense (ADR 0075).
 * Keyed by its group and key, as in `concept:<key>` and `coverage:<key>`.
 */
export interface PresetChoice {
  readonly key: string;
  readonly name: string;
  readonly group:
    "concept" | "line" | "protection" | "coverage" | "front" | "linebackers";
  /** The heading it is listed under, where its kind is split in two. */
  readonly section?: string;
  readonly hint?: string;
  readonly on: boolean;
  readonly available: boolean;
  /** Why this one cannot be called now, when its kind's usual reason is wrong. */
  readonly whyOff?: string;
}

export const PRESET_GROUP_NAMES: Readonly<
  Record<PresetChoice["group"], string>
> = Object.freeze({
  concept: "Concepts",
  line: "Line calls",
  protection: "Protections",
  coverage: "Coverages",
  front: "Front calls",
  linebackers: "Linebacker calls",
});
