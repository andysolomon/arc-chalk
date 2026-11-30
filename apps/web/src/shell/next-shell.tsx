import { RegistryProvider } from "@effect/atom-react";
import type { ComponentProps } from "react";

import { ChalkApp } from "../components/chalk-app";
import { editorAtoms } from "../state/editor-atoms";
import { NextTabBar } from "./next-tab-bar";
import "./kit/tokens.css";
import "./kit/controls.css";

/**
 * The redesign's shell (#280). Today's sidebar, field and inspector render
 * inside it under the new tab bar until each one is redrawn.
 */
export default function NextShell(
  props: Omit<ComponentProps<typeof ChalkApp>, "tabBar">,
) {
  const atoms = editorAtoms(props.runtime.editorStore);
  return (
    <RegistryProvider>
      <ChalkApp {...props} tabBar={<NextTabBar atoms={atoms} />} />
    </RegistryProvider>
  );
}
