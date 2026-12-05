// First, so the shell's own stylesheets, which the router's imports load,
// come after it and win where both style one element.
import "./styles/app.css";

import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { CloudProviders } from "./app/cloud-providers";
import { lockPageZoom } from "./app/page-zoom";
import { router } from "./app/router";
import { followTheme } from "./app/theme";

const root = document.getElementById("root");

if (!root) throw new Error("Chalk could not find its application root.");

lockPageZoom();
followTheme();

createRoot(root).render(
  <StrictMode>
    <CloudProviders>
      <RouterProvider router={router} />
    </CloudProviders>
  </StrictMode>,
);
