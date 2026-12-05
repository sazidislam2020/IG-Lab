// The hero picture: a still drawing first, then the live 3D arm on top once
// the browser is idle (three.js is a separate chunk, loaded with React.lazy).
// No WebGL, or the scene fails: the drawing simply stays.
import { lazy, Suspense, useEffect, useState } from "react";
import RobotFallback from "./RobotFallback";

// If the chunk can't load (offline, old deploy), report a failure instead
// of throwing into the app's error boundary.
function LoadFailed({ onFail }) {
  useEffect(() => onFail?.(), [onFail]);
  return null;
}
const RobotHero = lazy(() => import("./RobotHero").catch(() => ({ default: LoadFailed })));

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
  } catch {
    return false;
  }
}

export default function HeroStage({ dark, label, chip }) {
  const [load, setLoad] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!hasWebGL()) return undefined;
    // Let the page paint and settle first.
    const ric = window.requestIdleCallback;
    const id = ric ? ric(() => setLoad(true), { timeout: 1200 }) : setTimeout(() => setLoad(true), 300);
    return () => (ric ? window.cancelIdleCallback(id) : clearTimeout(id));
  }, []);

  return (
    <div className="ln-robot" role="img" aria-label={label}>
      <div className={`ln-robot-fallback${ready && !failed ? " ln-hidden" : ""}`}>
        <RobotFallback />
      </div>
      {load && !failed && (
        <Suspense fallback={null}>
          <div className={`ln-robot-live${ready ? " ln-shown" : ""}`}>
            <RobotHero dark={dark} onReady={() => setReady(true)} onFail={() => setFailed(true)} />
          </div>
        </Suspense>
      )}
      {chip && (
        <span className="ln-robot-chip" aria-hidden="true">
          <span className="ln-live-dot" />
          {chip}
        </span>
      )}
    </div>
  );
}
