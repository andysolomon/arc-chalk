import {
  revisionRows,
  unitName,
  type Concept,
  type GamePlan,
  type GamePlanRevision,
  type PlayDocument,
} from "@chalk/domain";
import {
  playbookOrderWords,
  preparedStamp,
  type PlaybookOrder,
} from "@chalk/exports";
import { useEffect, useMemo, useState } from "react";

import type {
  LibraryBrowserState,
  LibrarySnapshot,
} from "../../app/editor-runtime";
import { bookDefaultOrder, bookPlaysInOrder } from "../../output/book-order";
import type { ResolvedSource } from "../../output/output-documents";
import type { OutputPorts, SourceChoice } from "../../output/output-spec";

/** What the screen knows about the chosen source once it has read it. */
export interface PrintSource {
  /** Every stored Play, with the open one standing in for its copy. */
  readonly library: readonly PlayDocument[] | undefined;
  readonly concepts: readonly Concept[];
  readonly plans: readonly GamePlan[];
  readonly plan: GamePlan | undefined;
  /** The plan's Prepared Revision, once read. */
  readonly revision: GamePlanRevision | undefined;
  /** The plan being read; nothing prints until it has been. */
  readonly loading: boolean;
  readonly resolved: ResolvedSource;
  /** Where a Full playbook starts: its install order once set, else its page's sort. */
  readonly startingOrder: PlaybookOrder;
  readonly hasInstallOrder: boolean;
}

interface PlanRead {
  readonly planId: string;
  readonly revisionId: string | undefined;
  readonly revision: GamePlanRevision | undefined;
  readonly plays: readonly PlayDocument[];
}

/**
 * The chosen source, read and resolved to the Plays it prints (#280,
 * W-000025). A Game plan prints its Prepared Revision, the packet as it
 * was prepared, unless the Coach picks its current plays; a section of the
 * plan prints that section alone. A Full playbook prints in the order the
 * Coach picks, starting from its install order. This is today's Print &
 * export's reading of a source, kept the same so both screens print the
 * same pages.
 */
export function usePrintSource({
  ports,
  currentPlay,
  snapshot,
  source,
}: {
  readonly ports: OutputPorts;
  readonly currentPlay: PlayDocument;
  readonly snapshot: LibrarySnapshot;
  readonly source: SourceChoice;
}): PrintSource {
  const [library, setLibrary] = useState<{
    readonly plays: readonly PlayDocument[];
    readonly concepts: readonly Concept[];
  }>();
  const [plans, setPlans] = useState<readonly GamePlan[]>([]);
  const [pageSort, setPageSort] = useState<LibraryBrowserState["sort"]>();
  const [read, setRead] = useState<PlanRead>();

  useEffect(() => {
    let cancelled = false;
    void ports.loadLibrary().then((loaded) => {
      if (!cancelled) setLibrary(loaded);
    });
    void ports.library
      .listGamePlans()
      .then((list) => {
        if (!cancelled) setPlans(list);
      })
      .catch(() => undefined);
    void ports.library
      .loadBrowserState()
      .then((state) => {
        if (!cancelled) setPageSort(state.sort);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [ports]);

  // A plan source chosen before the plans were read names the first plan.
  const plan =
    source.kind === "plan"
      ? (plans.find(({ id }) => id === source.planId) ??
        (source.planId === "" ? plans[0] : undefined))
      : undefined;
  const planId = plan?.id;
  const revisionId = plan?.preparedRevisionId;
  const planCalls = plan?.calls;
  useEffect(() => {
    if (!planId || !planCalls) return;
    let cancelled = false;
    void Promise.all([
      revisionId
        ? ports.library.getGamePlanRevision(revisionId)
        : Promise.resolve(undefined),
      Promise.all(planCalls.map((call) => ports.library.getPlay(call.playId))),
    ]).then(([revision, stored]) => {
      if (cancelled) return;
      setRead({
        planId,
        revisionId,
        revision,
        plays: stored.flatMap((entry) => (entry ? [entry.document] : [])),
      });
    });
    return () => {
      cancelled = true;
    };
  }, [planCalls, planId, ports.library, revisionId]);
  // Only what was read for this plan, at its current Prepared Revision:
  // another plan's packet is never taken for this one.
  const readHere =
    read &&
    plan &&
    read.planId === plan.id &&
    read.revisionId === plan.preparedRevisionId
      ? read
      : undefined;
  const revision = readHere?.revision;
  const planPlays = readHere?.plays;
  const loading = source.kind === "plan" && plan !== undefined && !readHere;

  const concepts = library?.concepts ?? snapshot.concepts;
  const startingOrder = bookDefaultOrder(
    pageSort === undefined ? {} : { sort: pageSort },
    snapshot.playbook,
  );
  const hasInstallOrder = (snapshot.playbook.playOrder?.length ?? 0) > 0;

  const resolved = useMemo<ResolvedSource>(() => {
    switch (source.kind) {
      case "current":
        return {
          kind: "current",
          label: currentPlay.name,
          plays: [currentPlay],
          unit: unitName(currentPlay.unit),
          unitId: currentPlay.unit,
          order: "the open play",
        };
      case "selection": {
        const byId = new Map(
          (library?.plays ?? [currentPlay]).map((play) => [play.id, play]),
        );
        const plays = source.playIds.flatMap((id) => byId.get(id) ?? []);
        return {
          kind: "selection",
          label:
            plays.length === 1
              ? plays[0]!.name
              : `${plays.length} selected plays`,
          plays,
          order: "in the order picked",
        };
      }
      case "plan":
        return planSource(plan, source, revision, planPlays, loading);
      case "book": {
        const order = source.order ?? startingOrder;
        return {
          kind: "book",
          label: snapshot.playbook.name,
          plays: bookPlaysInOrder(
            library?.plays ?? [],
            order,
            snapshot.members,
            concepts,
            snapshot.playbook.playOrder,
          ),
          order: playbookOrderWords[order],
          bookOrder: order,
        };
      }
    }
  }, [
    concepts,
    currentPlay,
    library,
    loading,
    plan,
    planPlays,
    revision,
    snapshot.members,
    snapshot.playbook.name,
    snapshot.playbook.playOrder,
    source,
    startingOrder,
  ]);

  return {
    library: library?.plays,
    concepts,
    plans,
    plan,
    revision,
    loading,
    resolved,
    startingOrder,
    hasInstallOrder,
  };
}

/** A plan's packet, a section of it, or its current plays. */
function planSource(
  plan: GamePlan | undefined,
  source: Extract<SourceChoice, { kind: "plan" }>,
  revision: GamePlanRevision | undefined,
  planPlays: readonly PlayDocument[] | undefined,
  loading: boolean,
): ResolvedSource {
  if (!plan) return { kind: "plan", label: "Game plan", plays: [], order: "" };
  if (loading) {
    return {
      kind: "plan",
      label: plan.name,
      plays: [],
      copy: "reading the plan…",
      unit: unitName(plan.unit),
      unitId: plan.unit,
      order: "",
    };
  }
  const usePacket = source.copy === "revision" && revision;
  const packet =
    usePacket && source.sectionId
      ? {
          ...revision,
          plan: {
            ...revision.plan,
            sections: revision.plan.sections.filter(
              ({ id }) => id === source.sectionId,
            ),
            calls: revision.plan.calls.filter((call) =>
              revision.plan.sections
                .find(({ id }) => id === source.sectionId)
                ?.callIds.includes(call.id),
            ),
          },
        }
      : usePacket
        ? revision
        : undefined;
  const sectionName = source.sectionId
    ? (plan.sections.find(({ id }) => id === source.sectionId)?.name ?? "")
    : "";
  const packetPlays = packet
    ? revisionRows(packet)
        .flatMap((section) => section.calls)
        .flatMap((row) => (row.play ? [row.play] : []))
    : [];
  const byId = new Map((planPlays ?? []).map((play) => [play.id, play]));
  const callIds = source.sectionId
    ? (plan.sections.find(({ id }) => id === source.sectionId)?.callIds ?? [])
    : plan.calls.map(({ id }) => id);
  const livePlays = callIds.flatMap((callId) => {
    const call = plan.calls.find(({ id }) => id === callId);
    const play = call ? byId.get(call.playId) : undefined;
    return play ? [play] : [];
  });
  return {
    kind: "plan",
    label: `${plan.name}${sectionName ? ` — ${sectionName}` : ""}`,
    plays: packet ? packetPlays : livePlays,
    ...(packet ? { revision: packet } : {}),
    copy: packet
      ? preparedStamp(packet).replace(/^P/, "p")
      : revision
        ? "current plays, not the prepared packet"
        : "current plays",
    unit: unitName(plan.unit),
    unitId: plan.unit,
    order: "in section order",
  };
}
