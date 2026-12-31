import {
  playbackShowsAnimation,
  playDocumentFromPublished,
  planPlay,
  publicIdFromSharePath,
  secretFromLocationHash,
  type ShareAccessOutcome,
  type SharePublication,
} from "@chalk/domain";
import {
  idlePlayback,
  resetPlayback,
  seekPlayback,
  setPlaybackRate,
  tickPlayback,
  togglePlayback,
  type PlaybackClock,
  type PlaybackRate,
} from "@chalk/editor";
import {
  buildRenderScene,
  buildSvgRenderScene,
  defaultPresentation,
} from "@chalk/render";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  applyLiveFieldPaint,
  livePlaybackPaint,
} from "../components/live-field-paint";
import { readPlaybackNow } from "../components/playback-now";
import { openShareFromLocation, type ShareOpenResult } from "./share-location";

/**
 * What the page a Share Link opens knows, and how its Play plays. The page
 * in `shell/share/` draws from here.
 */

/** Why the page shows a sentence instead of the publication. */
export type ShareStop = "missing-secret" | "revoked" | "expired" | "not-valid";

export type ShareSession =
  | { readonly phase: "loading" }
  | {
      readonly phase: "message";
      readonly stop: ShareStop;
      readonly message: string;
    }
  | {
      readonly phase: "ready";
      readonly publication: SharePublication;
      readonly index: number;
      readonly publicId: string;
      readonly secret: string;
    };

const STOP_COPY: Record<ShareStop, string> = {
  "missing-secret":
    "This Share Link needs its full address, including the part after #. Anyone with the complete link can view the publication.",
  revoked: "This Share Link has been revoked.",
  expired: "This Share Link has expired.",
  "not-valid": "This Share Link is not valid.",
};

function stopFor(outcome: ShareAccessOutcome): ShareStop {
  switch (outcome) {
    case "revoked":
      return "revoked";
    case "expired":
      return "expired";
    case "granted":
    case "invalid-secret":
    case "not-found":
      return "not-valid";
  }
}

function stopped(stop: ShareStop): ShareSession {
  return { phase: "message", stop, message: STOP_COPY[stop] };
}

export type OpenShare = (input: {
  publicId: string;
  secret: string;
}) => Promise<ShareOpenResult>;

export type LoadAttachment = (input: {
  publicId: string;
  secret: string;
  hash: string;
}) => Promise<string | undefined>;

/** Opens the link in the address bar once, and moves between its Plays. */
export function useShareSession(
  openShare: OpenShare,
): readonly [ShareSession, (index: number) => void] {
  const [state, setState] = useState<ShareSession>({ phase: "loading" });

  useEffect(() => {
    let cancelled = false;
    const publicId = publicIdFromSharePath(window.location.pathname);
    const secret = secretFromLocationHash(window.location.hash);
    void openShareFromLocation(openShare).then((result) => {
      if (cancelled) return;
      if ("status" in result) {
        setState(
          stopped(
            result.status === "missing-secret" ? "missing-secret" : "not-valid",
          ),
        );
        return;
      }
      if (result.outcome !== "granted" || !result.publication) {
        setState(stopped(stopFor(result.outcome)));
        return;
      }
      if (!publicId || !secret) {
        setState(stopped("not-valid"));
        return;
      }
      setState({
        phase: "ready",
        publication: result.publication,
        index: 0,
        publicId,
        secret,
      });
    });
    return () => {
      cancelled = true;
    };
  }, [openShare]);

  const setIndex = useCallback((index: number) => {
    setState((current) =>
      current.phase === "ready" ? { ...current, index } : current,
    );
  }, []);

  return [state, setIndex];
}

/** The Play at `index`, drawn for presenting, and its clock. */
export function useSharePlayback({
  index,
  onIndex,
  publication,
}: {
  readonly index: number;
  readonly onIndex: (index: number) => void;
  readonly publication: SharePublication;
}) {
  const entry = publication.entries[index] ?? publication.entries[0]!;
  const play = useMemo(
    () => playDocumentFromPublished(entry.play),
    [entry.play],
  );
  const plan = useMemo(() => planPlay(play), [play]);
  const svgRef = useRef<SVGSVGElement>(null);
  const clockRef = useRef<PlaybackClock>(idlePlayback(plan.startMs));
  const [clock, setClock] = useState<PlaybackClock>(() =>
    idlePlayback(plan.startMs),
  );
  const showAnimation = playbackShowsAnimation(
    clock.timeMs,
    plan.startMs,
    clock.playing,
  );
  // The clock in state holds still while the Play runs, so the field is drawn
  // where the run started and the frame loop moves it from there.
  const scene = useMemo(
    () =>
      buildSvgRenderScene(
        buildRenderScene(play, {
          presentation: {
            ...defaultPresentation,
            present: true,
            pageKind:
              publication.presentation.fieldStyle === "blank"
                ? "blank"
                : "full",
          },
          ...(showAnimation
            ? { atMs: clock.timeMs, playing: clock.playing }
            : {}),
        }),
      ),
    [
      clock.playing,
      clock.timeMs,
      play,
      publication.presentation.fieldStyle,
      showAnimation,
    ],
  );
  const reducedMotion =
    typeof globalThis.matchMedia === "function" &&
    globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const bounds = useMemo(
    () => ({ startMs: plan.startMs, endMs: plan.endMs }),
    [plan.startMs, plan.endMs],
  );

  const run = useCallback((next: PlaybackClock) => {
    clockRef.current = next;
    setClock(next);
  }, []);

  useLayoutEffect(() => {
    svgRef.current?.setAttribute("data-playback-time", String(clock.timeMs));
  }, [clock.timeMs]);

  useEffect(() => {
    if (!clock.playing) return;
    let frame = 0;
    const loop = (now: number) => {
      const next = tickPlayback(clockRef.current, now, bounds);
      if (!next.playing) {
        run(next);
        return;
      }
      clockRef.current = next;
      const svg = svgRef.current;
      if (svg) {
        applyLiveFieldPaint(svg, {
          playback: livePlaybackPaint(play, plan, next.timeMs),
        });
        svg.setAttribute("data-playback-time", String(next.timeMs));
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [clock.playing, bounds, plan, play, run]);

  const toggle = useCallback(() => {
    run(
      togglePlayback(clockRef.current, readPlaybackNow(), bounds, {
        reducedMotion,
      }),
    );
  }, [bounds, reducedMotion, run]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // A control that took the key, such as a focused button, keeps it.
      if (event.defaultPrevented) return;
      if (event.key === " ") {
        event.preventDefault();
        toggle();
      } else if (event.key === "ArrowRight") {
        onIndex(Math.min(publication.entries.length - 1, index + 1));
      } else if (event.key === "ArrowLeft") {
        onIndex(Math.max(0, index - 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, onIndex, publication.entries.length, toggle]);

  const rate = useCallback(
    (value: PlaybackRate) =>
      run(setPlaybackRate(clockRef.current, value, readPlaybackNow())),
    [run],
  );

  const reset = useCallback(
    () => run(resetPlayback(clockRef.current, bounds.startMs)),
    [bounds.startMs, run],
  );

  const seek = useCallback(
    (timeMs: number) => run(seekPlayback(clockRef.current, timeMs, bounds)),
    [bounds, run],
  );

  return {
    entry,
    plan,
    scene,
    svgRef,
    clock,
    /** The publication asks for a timeline, and the Play has something to play. */
    playable: publication.presentation.playback && plan.items.length > 0,
    toggle,
    rate,
    reset,
    seek,
  };
}

/** Loads an attached image's address once, if the page can. */
export function useAttachmentUrl(
  hash: string,
  load?: (hash: string) => Promise<string | undefined>,
): string | undefined {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!load) return;
    let cancelled = false;
    void load(hash).then((next) => {
      if (!cancelled) setUrl(next);
    });
    return () => {
      cancelled = true;
    };
  }, [hash, load]);
  return url;
}
