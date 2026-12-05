// The live 3D arm for the landing hero. Loaded with React.lazy from
// HeroStage, so three.js stays out of the first paint. The scene itself
// (lights, plate, pick-and-place loop, pausing) is in robotScene.js.
import { useEffect, useRef } from "react";
import { createRobotScene } from "./robotScene";

export default function RobotHero({ dark, onReady, onFail }) {
  const box = useRef(null);
  const scene = useRef(null);
  // Latest props for the mount effect without re-creating the scene.
  const props = useRef({ dark, onReady, onFail });
  props.current = { dark, onReady, onFail };

  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let s;
    try {
      s = createRobotScene(el, { dark: props.current.dark, still: reduce.matches });
    } catch {
      props.current.onFail?.();
      return undefined;
    }
    scene.current = s;
    const shown = requestAnimationFrame(() => props.current.onReady?.());

    const onReduce = () => s.setStill(reduce.matches);
    reduce.addEventListener?.("change", onReduce);

    // Desktop only: the stage turns a little toward the mouse.
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const onMove = (e) => {
      const r = el.getBoundingClientRect();
      s.setPointer(
        (e.clientX - (r.left + r.width / 2)) / (window.innerWidth / 2),
        (e.clientY - (r.top + r.height / 2)) / (window.innerHeight / 2)
      );
    };
    if (fine) window.addEventListener("pointermove", onMove, { passive: true });

    const onLost = (e) => {
      e.preventDefault();
      props.current.onFail?.();
    };
    s.canvas.addEventListener("webglcontextlost", onLost);

    return () => {
      cancelAnimationFrame(shown);
      reduce.removeEventListener?.("change", onReduce);
      if (fine) window.removeEventListener("pointermove", onMove);
      s.canvas.removeEventListener("webglcontextlost", onLost);
      s.dispose();
      scene.current = null;
    };
  }, []);

  useEffect(() => {
    scene.current?.setDark(dark);
  }, [dark]);

  return <div ref={box} className="ln-robot-canvas" />;
}
