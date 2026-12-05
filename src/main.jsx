import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./index.css";
import { responsiveCSS } from "./lib/responsive";

// Inject responsive base styles
const style = document.createElement("style");
style.textContent = responsiveCSS;
document.head.appendChild(style);

console.log("🚀 Ignite Lab starting...");

// Fix: pressing the browser Back button sometimes restores a stale cached
// page (bfcache) — e.g. an old landing-page template. If the page is being
// restored from the back-forward cache, force a fresh load instead.
window.addEventListener("pageshow", (event) => {
  if (event.persisted) {
    window.location.reload();
  }
});

// NOTE: StrictMode is not used here. It was turned off for the old 3D page;
// the new robot lab cleans up after itself, but other pages haven't been
// checked under StrictMode's double effects yet.
createRoot(document.getElementById("root")).render(
  <App />
);