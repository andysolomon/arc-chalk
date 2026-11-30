import type { GamePlan, GamePlanRevision } from "@chalk/domain";
import {
  defaultBookConfigs,
  defaultCallSheetConfig,
  defaultWristbandConfig,
  reconcileCallSheetConfig,
  reconcileWristbandConfig,
  type BookConfigs,
  type CallSheetConfig,
  type WristbandConfig,
} from "@chalk/exports";
import { useEffect, useMemo, useState } from "react";

import type { OutputPorts } from "../../output/output-spec";

export interface FormatConfigs {
  /** The plan's call sheet layout, when a plan's packet prints. */
  readonly sheet: CallSheetConfig | undefined;
  readonly setSheet: (next: CallSheetConfig) => void;
  /** The plan's wristband inserts, when a plan's packet prints. */
  readonly band: WristbandConfig | undefined;
  readonly setBand: (next: WristbandConfig) => void;
  readonly books: BookConfigs;
  readonly setBooks: (next: BookConfigs) => void;
}

/**
 * Each format's own layout, kept on this device (#280, W-000025). A call
 * sheet and a wristband are laid out per plan: the stored layout brought up
 * to date with the plan it prints, or the plan's own starting layout. The
 * binder and the handout keep one layout each. Every change is saved as it
 * is made, the same store today's Print & export reads.
 */
export function useFormatConfigs({
  ports,
  plan,
  sheetPlan,
  packet,
}: {
  readonly ports: OutputPorts;
  readonly plan: GamePlan | undefined;
  /** The plan the sheet is laid out from: the packet's own copy when it prints. */
  readonly sheetPlan: GamePlan | undefined;
  readonly packet: GamePlanRevision | undefined;
}): FormatConfigs {
  const [sheets, setSheets] = useState<
    Readonly<Record<string, CallSheetConfig>>
  >({});
  const [bands, setBands] = useState<Readonly<Record<string, WristbandConfig>>>(
    {},
  );
  const [books, setBookState] = useState<BookConfigs>(defaultBookConfigs);

  useEffect(() => {
    let cancelled = false;
    const { library } = ports;
    void library
      .loadCallSheetConfigs()
      .then((configs) => {
        if (!cancelled) setSheets(configs);
      })
      .catch(() => undefined);
    void library
      .loadWristbandConfigs()
      .then((configs) => {
        if (!cancelled) setBands(configs);
      })
      .catch(() => undefined);
    void library
      .loadBookConfigs()
      .then((configs) => {
        if (!cancelled) setBookState(configs);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [ports]);

  const sheet = useMemo(() => {
    if (!plan || !sheetPlan) return undefined;
    const stored = sheets[plan.id];
    return stored
      ? reconcileCallSheetConfig(stored, sheetPlan)
      : defaultCallSheetConfig(sheetPlan);
  }, [plan, sheetPlan, sheets]);
  const band = useMemo(() => {
    if (!plan || !packet) return undefined;
    const stored = bands[plan.id];
    return stored
      ? reconcileWristbandConfig(stored, packet)
      : defaultWristbandConfig(packet);
  }, [bands, packet, plan]);

  return {
    sheet,
    setSheet: (next) => {
      if (!plan) return;
      setSheets((current) => ({ ...current, [plan.id]: next }));
      void ports.library
        .saveCallSheetConfig(plan.id, next)
        .catch(() => undefined);
    },
    band,
    setBand: (next) => {
      if (!plan) return;
      setBands((current) => ({ ...current, [plan.id]: next }));
      void ports.library
        .saveWristbandConfig(plan.id, next)
        .catch(() => undefined);
    },
    books,
    setBooks: (next) => {
      setBookState(next);
      void ports.library.saveBookConfigs(next).catch(() => undefined);
    },
  };
}
