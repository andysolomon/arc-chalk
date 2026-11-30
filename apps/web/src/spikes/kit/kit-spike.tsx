/**
 * The spike screen for #282: board 25's four menus and board 09's Settings
 * dialog, built in one headless kit at POINTER or TOUCH. `kit` and
 * `density` in the query string pick which; a coarse pointer means TOUCH.
 */
import { lazy, Suspense, useState } from "react";

import "./kit-spike.css";

const KITS = {
  "react-aria": {
    name: "React Aria Components",
    Kit: lazy(() => import("./react-aria")),
  },
  "base-ui": { name: "Base UI", Kit: lazy(() => import("./base-ui")) },
} as const;

type KitId = keyof typeof KITS;
type Density = "pointer" | "touch";

function readQuery(): { kit: KitId; density: Density } {
  const query = new URLSearchParams(window.location.search);
  const kit = query.get("kit") === "base-ui" ? "base-ui" : "react-aria";
  const asked = query.get("density");
  const density =
    asked === "touch" || asked === "pointer"
      ? asked
      : window.matchMedia("(pointer: coarse)").matches
        ? "touch"
        : "pointer";
  return { kit, density };
}

function hrefWith(key: string, value: string): string {
  const query = new URLSearchParams(window.location.search);
  query.set(key, value);
  return `?${query.toString()}`;
}

export default function KitSpike() {
  const [{ kit, density }] = useState(readQuery);
  const [chosen, setChosen] = useState("Nothing yet");
  const { Kit, name } = KITS[kit];
  return (
    <main className="kit-spike" data-density={density} data-kit={kit}>
      <div className="kit-head">
        <div className="kit-title">
          <h1>Menus</h1>
          <p>
            Board 25&apos;s menus and board 09&apos;s Settings in {name}. Every
            row is {density === "touch" ? "44" : "28"} px.
          </p>
        </div>
        <div className="kit-switches">
          <nav aria-label="Kit" className="kit-switch">
            {(Object.keys(KITS) as KitId[]).map((id) => (
              <a
                aria-current={id === kit ? "page" : undefined}
                href={hrefWith("kit", id)}
                key={id}
              >
                {KITS[id].name}
              </a>
            ))}
          </nav>
          <nav aria-label="Density" className="kit-switch">
            {(["pointer", "touch"] as const).map((id) => (
              <a
                aria-current={id === density ? "page" : undefined}
                href={hrefWith("density", id)}
                key={id}
              >
                {id === "pointer" ? "Pointer" : "Touch"}
              </a>
            ))}
          </nav>
        </div>
      </div>
      <p className="kit-status">
        Last chosen: <output aria-label="Last chosen">{chosen}</output>
      </p>
      <Suspense fallback={null}>
        <Kit onChoose={(row) => setChosen(row.label)} />
      </Suspense>
    </main>
  );
}
