import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import CommandApp from "./command/App.jsx";

// The hospital console (kiosk and ?classic=1) and the engineering view keep their
// original code and styles, loaded only when opened.
const Legacy = lazy(() => import("./App.jsx"));
const params = new URLSearchParams(location.search);
const legacy = location.pathname === "/kiosk" || params.get("classic") === "1" || params.get("tools") === "1";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    {legacy ? (
      <Suspense fallback={null}>
        <Legacy />
      </Suspense>
    ) : (
      <CommandApp />
    )}
  </StrictMode>,
);
