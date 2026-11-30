/**
 * The spike screen for #282: board 25's four menus and board 09's Settings
 * dialog, built in React Aria Components at POINTER or TOUCH. `density` in
 * the query string picks which; without it a coarse pointer means TOUCH.
 */
import { useState } from "react";

import ReactAriaKit from "./react-aria";

import "./kit-spike.css";

type Density = "pointer" | "touch";

function readDensity(): Density {
  const asked = new URLSearchParams(window.location.search).get("density");
  if (asked === "touch" || asked === "pointer") return asked;
  return window.matchMedia("(pointer: coarse)").matches ? "touch" : "pointer";
}

function hrefWith(density: Density): string {
  const query = new URLSearchParams(window.location.search);
  query.set("density", density);
  return `?${query.toString()}`;
}

export default function KitSpike() {
  const [density] = useState(readDensity);
  const [chosen, setChosen] = useState("Nothing yet");
  return (
    <main className="kit-spike" data-density={density}>
      <div className="kit-head">
        <div className="kit-title">
          <h1>Menus</h1>
          <p>
            Board 25&apos;s menus and board 09&apos;s Settings in React Aria
            Components. Every row is {density === "touch" ? "44" : "28"} px.
          </p>
        </div>
        <nav aria-label="Density" className="kit-switch">
          {(["pointer", "touch"] as const).map((id) => (
            <a
              aria-current={id === density ? "page" : undefined}
              href={hrefWith(id)}
              key={id}
            >
              {id === "pointer" ? "Pointer" : "Touch"}
            </a>
          ))}
        </nav>
      </div>
      <p className="kit-status">
        Last chosen: <output aria-label="Last chosen">{chosen}</output>
      </p>
      <ReactAriaKit onChoose={(row) => setChosen(row.label)} />
    </main>
  );
}
