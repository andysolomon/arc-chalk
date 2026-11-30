import { RegistryProvider, useAtomSet, useAtomValue } from "@effect/atom-react";
import type { PlayDocument } from "@chalk/domain";
import {
  affectedLiveEntities,
  createPaintLoop,
  fieldInteraction,
  idleFieldInteraction,
  type EditorStore,
  type FieldInteractionEvent,
  type FieldInteractionModel,
  type PaintLoopSample,
} from "@chalk/editor";
import {
  buildRenderScene,
  buildSvgRenderScene,
  projectTranslation,
  unprojectPoint,
  type SvgProjection,
} from "@chalk/render";
import { Atom } from "effect/reactivity";
import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
} from "react";

import { FieldDiagram } from "../../components/field-diagram";
import {
  applyLiveFieldPaint,
  type LiveFieldPaint,
} from "../../components/live-field-paint";
import { editorAtoms, type EditorAtoms } from "../../state/editor-atoms";
import "./atom-spike.css";

/**
 * Spike for W-000007: read the editor store through an atom and drag a man
 * across it without re-rendering what reads the atom on every pointer move.
 * Live paint moves the SVG during the gesture, as the editor does today; the
 * store, and so the atom, changes once, when the gesture ends.
 */

/** The last drag's frame times, kept in a local atom for the panel. */
const lastDragAtom = Atom.make<PaintLoopSample | undefined>(undefined);

/** No man is drawn picked: the spike measures the atom, not selection. */
const NO_SELECTION: ReadonlySet<string> = new Set();

/**
 * Counts this component's commits and writes the count onto its element in
 * development builds, so the spike's spec can read it. Nothing ships it.
 */
function useRenderCount<T extends Element>() {
  const ref = useRef<T | null>(null);
  const count = useRef(0);
  useLayoutEffect(() => {
    if (!import.meta.env.DEV) return;
    count.current += 1;
    ref.current?.setAttribute("data-render-count", String(count.current));
  });
  return ref;
}

function depthWindow(projection: SvgProjection) {
  return {
    minDepthYards: unprojectPoint(
      { x: 0, y: projection.height - 6 },
      projection,
    ).depthYards,
    maxDepthYards: unprojectPoint({ x: 0, y: 6 }, projection).depthYards,
  };
}

function SpikeField({ atoms }: { atoms: EditorAtoms }) {
  const play = useAtomValue(atoms.document);
  if (!play) return <p>Opening the Play…</p>;
  return <SpikeFieldFor atoms={atoms} play={play} />;
}

function SpikeFieldFor({
  atoms,
  play,
}: {
  atoms: EditorAtoms;
  play: PlayDocument;
}) {
  const applyEdit = useAtomSet(atoms.applyEdit);
  const setLastDrag = useAtomSet(lastDragAtom);
  const countRef = useRenderCount<HTMLDivElement>();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const livePreviewRef = useRef<LiveFieldPaint | undefined>(undefined);
  const modelRef = useRef<FieldInteractionModel>(idleFieldInteraction);
  const pendingRef = useRef<FieldInteractionEvent[]>([]);
  const [paintLoop] = useState(() =>
    createPaintLoop({
      now: () => performance.now(),
      requestAnimationFrame: (callback) => requestAnimationFrame(callback),
      cancelAnimationFrame: (handle) => cancelAnimationFrame(handle),
    }),
  );
  const scene = useMemo(
    () => buildSvgRenderScene(buildRenderScene(play)),
    [play],
  );

  // A new Play from the store replaces the live paint the drag left held.
  useLayoutEffect(() => {
    livePreviewRef.current = undefined;
    if (svgRef.current) applyLiveFieldPaint(svgRef.current, undefined);
  }, [play]);

  const pointerInput = (event: PointerEvent<SVGSVGElement>) => {
    const bounds = svgRef.current?.getBoundingClientRect();
    const frame = bounds
      ? {
          x:
            ((event.clientX - bounds.left) / bounds.width) *
            scene.viewport.width,
          y:
            ((event.clientY - bounds.top) / bounds.height) *
            scene.viewport.height,
        }
      : { x: 0, y: 0 };
    return {
      point: unprojectPoint(frame, scene.viewport),
      pointerId: event.pointerId,
      shiftKey: event.shiftKey,
      button: event.button,
      pointerType: event.pointerType,
    };
  };

  const dispatch = (
    event: FieldInteractionEvent,
    document: PlayDocument,
    model: FieldInteractionModel = modelRef.current,
  ) => {
    const drawnWidth = svgRef.current?.getBoundingClientRect().width ?? 0;
    const zoom = drawnWidth > 0 ? drawnWidth / scene.viewport.width : 1;
    return fieldInteraction(model, event, {
      document,
      scene: buildRenderScene(document),
      screenScale: {
        lateralPixelsPerYard: scene.viewport.lateralPixelsPerYard * zoom,
        depthPixelsPerYard: scene.viewport.depthPixelsPerYard * zoom,
      },
      snap: { enabled: true, grid: "off" },
      tool: "select",
      depthWindow: depthWindow(scene.viewport),
    });
  };

  const paint = (model: FieldInteractionModel) => {
    const gesture = model.gesture;
    if (gesture.kind !== "moving") return;
    const delta = projectTranslation(gesture.translation, scene.viewport);
    livePreviewRef.current = {
      move: {
        dx: delta.x,
        dy: delta.y,
        ...affectedLiveEntities(play, gesture.items),
      },
    };
    if (svgRef.current)
      applyLiveFieldPaint(svgRef.current, livePreviewRef.current);
  };

  const flush = () => {
    const pending = pendingRef.current;
    pendingRef.current = [];
    for (const event of pending) {
      modelRef.current = dispatch(event, play).model;
    }
    paint(modelRef.current);
  };

  return (
    <div className="atom-spike-field" ref={countRef} data-testid="spike-field">
      <FieldDiagram
        livePreviewRef={livePreviewRef}
        scene={scene}
        selection={NO_SELECTION}
        svgRef={svgRef}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          paintLoop.reset();
          modelRef.current = dispatch(
            { type: "pointer-down", input: pointerInput(event) },
            play,
          ).model;
        }}
        onPointerMove={(event) => {
          if (modelRef.current.gesture.kind === "idle") return;
          pendingRef.current.push({
            type: "pointer-move",
            input: pointerInput(event),
          });
          paintLoop.schedule(performance.now(), flush);
        }}
        onPointerUp={(event) => {
          paintLoop.flush();
          const up: FieldInteractionEvent = {
            type: "pointer-up",
            input: pointerInput(event),
          };
          const held = modelRef.current;
          const result = dispatch(up, play, held);
          modelRef.current = result.model;
          const sample = paintLoop.sample();
          if (sample.frames > 0) setLastDrag(sample);
          if (!result.command) return;
          // Built again on the Play the save queue finds when its turn runs,
          // the way the editor builds every gesture's command.
          applyEdit({
            build: (document) => dispatch(up, document, held).command,
          });
        }}
        onPointerCancel={() => {
          paintLoop.cancel();
          pendingRef.current = [];
          modelRef.current = dispatch({ type: "pointer-cancel" }, play).model;
          livePreviewRef.current = undefined;
          if (svgRef.current) applyLiveFieldPaint(svgRef.current, undefined);
        }}
      />
    </div>
  );
}

function SpikeRoster({ atoms }: { atoms: EditorAtoms }) {
  const players = useAtomValue(atoms.players);
  const countRef = useRenderCount<HTMLElement>();
  return (
    <section
      aria-label="Players"
      className="atom-spike-roster"
      data-testid="spike-roster"
      ref={countRef}
    >
      <h2>{players.length} players</h2>
      <ul>
        {players.map((player) => (
          <li key={player.id}>{player.label || player.id}</li>
        ))}
      </ul>
    </section>
  );
}

function SpikeFrameTimes() {
  const sample = useAtomValue(lastDragAtom);
  return (
    <section aria-label="Last drag" className="atom-spike-frames">
      <h2>Last drag</h2>
      {sample ? (
        <dl>
          <dt>Frames</dt>
          <dd data-testid="drag-frames">{sample.frames}</dd>
          <dt>Frame p95</dt>
          <dd data-testid="drag-frame-p95">
            {sample.p95FrameMs.toFixed(1)} ms
          </dd>
          <dt>Input to paint p95</dt>
          <dd>{sample.p95InputToPaintMs.toFixed(1)} ms</dd>
          <dt>Frames per second</dt>
          <dd>{sample.fps.toFixed(0)}</dd>
        </dl>
      ) : (
        <p>Drag a player to measure it.</p>
      )}
    </section>
  );
}

function SpikeScreen({ atoms }: { atoms: EditorAtoms }) {
  return (
    <main className="atom-spike">
      <header>
        <h1>Atom spike</h1>
      </header>
      <SpikeField atoms={atoms} />
      <aside>
        <SpikeRoster atoms={atoms} />
        <SpikeFrameTimes />
      </aside>
    </main>
  );
}

export default function AtomSpike({
  editorStore,
}: {
  editorStore: EditorStore;
}) {
  const atoms = editorAtoms(editorStore);
  return (
    <RegistryProvider>
      <SpikeScreen atoms={atoms} />
    </RegistryProvider>
  );
}
