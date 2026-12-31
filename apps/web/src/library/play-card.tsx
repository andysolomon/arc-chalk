import { CLASSIFICATION_SEPARATOR, type PlayDocument } from "@chalk/domain";
import type { PlaySearchProjection } from "@chalk/local-db";
import {
  buildRenderScene,
  buildSvgRenderScene,
  type Presentation,
} from "@chalk/render";
import { useMemo } from "react";

import { playFrame } from "../components/export-diagram";
import { FieldDiagram } from "../components/field-diagram";
import { UnitBadge } from "../components/unit-badge";

export function PlayMeta({ member }: { member: PlaySearchProjection }) {
  const type =
    member.playTypeId === undefined
      ? undefined
      : (member.playTypeName ?? member.playTypeId);
  return (
    <span className="playbook-card-type">
      <UnitBadge unit={member.unit} />
      {type === undefined ? "" : `${CLASSIFICATION_SEPARATOR}${type}`}
      {member.tags[0] ? `${CLASSIFICATION_SEPARATOR}${member.tags[0]}` : ""}
    </span>
  );
}

/**
 * The Play drawn the way the editor draws it, cropped to what the Play
 * uses: read from the book, never edited here.
 */
export function PlayCardDiagram({
  play,
  presentation,
}: {
  play: PlayDocument;
  presentation: Presentation;
}) {
  const scene = useMemo(
    () => buildSvgRenderScene(buildRenderScene(play, { presentation })),
    [play, presentation],
  );
  return <FieldDiagram camera={playFrame(scene)} scene={scene} />;
}
