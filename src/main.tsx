import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";
import { ErrorBoundary } from "./app/ErrorBoundary";
import { applyTheme, getStoredTheme } from "./shared/lib/theme";

// Before the first paint, so the chosen theme never flashes the other one.
applyTheme(getStoredTheme());

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
);
