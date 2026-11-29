import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";
import { StoreProvider } from "./lib/store";
import { ConfirmHost } from "./components/Confirm";
import { applyTheme, watchSystemTheme } from "./lib/theme";
import { captureRef } from "./lib/backend";
import { inject } from "@vercel/analytics";

// Arrived through a friend's invite link? Keep the code until they sign in.
captureRef();
// Visitor counts (no cookies, nothing personal). Only runs on the live site.
if (/(^|\.)clutchup\.org$/.test(window.location.hostname)) inject({ mode: "production" });

applyTheme();
watchSystemTheme();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <StoreProvider>
      <App />
      <ConfirmHost />
    </StoreProvider>
  </StrictMode>,
);
