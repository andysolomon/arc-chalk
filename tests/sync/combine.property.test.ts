// "Combine manually" in the Conflict Inbox, checked on generated pairs of
// versions and picks (see combine-properties.ts). The formal-chalk claim
// combine-keeps-play-whole runs the same properties with more cases.
import { combinePlayDocuments } from "@chalk/sync";
import { describe, expect, it } from "vitest";

import {
  build,
  caseArb,
  fc,
  properties,
  versions,
  type PropertyName,
} from "./combine-properties";

const all = Object.keys(properties) as PropertyName[];

describe("Combine manually", () => {
  for (const name of all) {
    it(`${name} holds for generated versions and picks`, () => {
      fc.assert(
        fc.property(caseArb, (input) => {
          const wrong = properties[name](build(input));
          if (wrong) throw new Error(wrong);
        }),
        { seed: 7, numRuns: 150 },
      );
    });
  }

  // Each case below is a bug combine-keeps-play-whole found, shrunk by
  // fast-check and given one real change on the other device.
  const bent = versions({
    start: "Stick — Thunder",
    shared: [{ kind: "add note", route: 0, text: "Win to the flat" }],
    thisDevice: [],
    otherDevice: [{ kind: "bend route", route: 0, by: 2 }],
  });

  it("a picked assignment this device also has saves: its actions get new ids", () => {
    const { local, remote } = bent;
    const assignment = remote.assignments[0]!;
    const combined = combinePlayDocuments(local, remote, {
      playerIds: [],
      pathIds: [],
      labelIds: [],
      assignmentIds: [assignment.id],
    });
    expect(
      properties.saves({
        base: local,
        donor: remote,
        picks: {
          playerIds: [],
          pathIds: [],
          labelIds: [],
          assignmentIds: [assignment.id],
        },
        combined,
      }),
    ).toBeUndefined();
  });

  it("a picked note on a picked route follows the copy, not this device's route", () => {
    const { local, remote } = bent;
    const route = remote.paths[0]!;
    const note = remote.labels.find(
      (label) => label.binding?.pathId === route.id,
    )!;
    const picks = {
      playerIds: [],
      pathIds: [route.id],
      labelIds: [note.id],
      assignmentIds: [],
    };
    const combined = combinePlayDocuments(local, remote, picks);
    expect(
      properties.picks_stay_attached({
        base: local,
        donor: remote,
        picks,
        combined,
      }),
    ).toBeUndefined();
  });

  it("a note picked without its route is left out, so the Play saves", () => {
    const { local, remote } = versions({
      start: "Stick — Thunder",
      shared: [],
      thisDevice: [],
      otherDevice: [
        { kind: "add route", man: 4, shape: 0 },
        { kind: "add note", route: 5, text: "Hot" },
      ],
    });
    const note = remote.labels.at(-1)!;
    const picks = {
      playerIds: [],
      pathIds: [],
      labelIds: [note.id],
      assignmentIds: [],
    };
    const combined = combinePlayDocuments(local, remote, picks);
    expect(
      properties.refs_resolve({ base: local, donor: remote, picks, combined }),
    ).toBeUndefined();
    expect(
      properties.saves({ base: local, donor: remote, picks, combined }),
    ).toBeUndefined();
    expect(combined.labels).toHaveLength(local.labels.length);
  });
});
