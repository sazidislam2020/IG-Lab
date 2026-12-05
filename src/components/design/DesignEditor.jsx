import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { makeElement, FONT_CHOICES, BINDINGS, uid, CERT_CANVAS, POSTER_CANVAS } from "../../lib/design/model";
import DesignRenderer from "./DesignRenderer";
import Icon from "../Icon";
import { Dialog, useToast } from "../admin/ui";
import "./DesignEditor.css";

/**
 * DesignEditor: full-screen canvas editor for certificates and posters.
 *
 * Client-side only: drag, rotation-aware resize, rotate, layers, properties,
 * image upload (stored as data URLs), fixed/variable text, live preview with
 * sample data, undo/redo, and PNG/PDF export supplied by the caller.
 *
 * Props:
 *   initialDesign  { canvas, elements }
 *   kind           'certificate' | 'poster'
 *   title
 *   onSave(design) → Promise<{ error? }>   caller persists
 *   onExportPNG(design) / onExportPDF(design) → Promise
 *   certDesign     certificate design shown inside poster `certificate` elements
 *   onBack()
 */
export default function DesignEditor({
  initialDesign,
  kind = "certificate",
  title = "Design",
  onSave,
  onExportPNG,
  onExportPDF,
  certDesign = null,
  onBack,
}) {
  const [design, setDesign] = useState(() =>
    initialDesign ? clone(initialDesign) : defaultFor(kind)
  );
  const [savedJson, setSavedJson] = useState(() => JSON.stringify(initialDesign ? clone(initialDesign) : defaultFor(kind)));
  const [selectedId, setSelectedId] = useState(null);
  const [preview, setPreview] = useState(false);
  const [scale, setScale] = useState(0.5);
  const [past, setPast] = useState([]);
  const [future, setFuture] = useState([]);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [narrow, setNarrow] = useState(() => window.matchMedia("(max-width: 899px)").matches);
  const [toastNode, toast] = useToast();

  const designRef = useRef(design);
  designRef.current = design;
  const idRef = useRef(selectedId);
  idRef.current = selectedId;
  const stageRef = useRef(null);
  const paperRef = useRef(null);
  const lastPushRef = useRef(0);

  const cw = design.canvas.width;
  const ch = design.canvas.height;
  const selected = useMemo(() => design.elements.find((e) => e.id === selectedId) || null, [design, selectedId]);
  const dirty = JSON.stringify(design) !== savedJson;

  // ── history ────────────────────────────────────────────────
  const pushPast = useCallback((force = false) => {
    const now = Date.now();
    if (!force && now - lastPushRef.current < 400) return;
    lastPushRef.current = now;
    setPast((p) => [...p.slice(-59), clone(designRef.current)]);
    setFuture([]);
  }, []);

  const setAndPush = useCallback(
    (updater, force = false) => {
      pushPast(force);
      setDesign((d) => (typeof updater === "function" ? updater(d) : updater));
    },
    [pushPast]
  );

  const undo = () => {
    if (!past.length) return;
    setFuture((f) => [...f, clone(designRef.current)]);
    setDesign(past[past.length - 1]);
    setPast((p) => p.slice(0, -1));
  };
  const redo = () => {
    if (!future.length) return;
    setPast((p) => [...p, clone(designRef.current)]);
    setDesign(future[future.length - 1]);
    setFuture((f) => f.slice(0, -1));
  };

  // ── element helpers ────────────────────────────────────────
  const updateEl = (id, patch) =>
    setDesign((d) => ({ ...d, elements: d.elements.map((e) => (e.id === id ? { ...e, ...patch } : e)) }));

  const mutateSelected = (fn) => {
    const id = idRef.current;
    if (!id) return;
    setAndPush((d) => ({ ...d, elements: d.elements.map((e) => (e.id === id ? fn(e) : e)) }));
  };

  const toggleLayer = (id, key) =>
    setAndPush((d) => ({ ...d, elements: d.elements.map((e) => (e.id === id ? { ...e, [key]: !e[key] } : e)) }), true);

  const addElement = (type) => {
    const base = makeElement(type, { x: Math.round(cw / 2 - 150), y: Math.round(ch / 2 - 30) });
    if (type === "certificate") {
      base.x = Math.round(cw / 2 - base.w / 2);
      base.y = Math.round(ch / 2 - base.h / 2);
    }
    setAndPush((d) => ({ ...d, elements: [...d.elements, base] }), true);
    setSelectedId(base.id);
    setPreview(false);
  };

  const removeSelected = () => {
    const id = idRef.current;
    if (!id) return;
    setAndPush((d) => ({ ...d, elements: d.elements.filter((e) => e.id !== id) }), true);
    setSelectedId(null);
  };

  const duplicateSelected = () => {
    const el = designRef.current.elements.find((e) => e.id === idRef.current);
    if (!el) return;
    const copy = { ...clone(el), id: uid(), x: el.x + 24, y: el.y + 24, name: `${el.name || el.type} copy` };
    setAndPush((d) => ({ ...d, elements: [...d.elements, copy] }), true);
    setSelectedId(copy.id);
  };

  const reorder = (id, dir) => {
    setAndPush((d) => {
      const arr = [...d.elements];
      const i = arr.findIndex((e) => e.id === id);
      const j = dir === "up" ? i + 1 : i - 1;
      if (i < 0 || j < 0 || j >= arr.length) return d;
      [arr[i], arr[j]] = [arr[j], arr[i]];
      return { ...d, elements: arr };
    }, true);
  };

  // ── keyboard (reads the latest handlers through a ref) ──────
  const keyActions = useRef({});
  keyActions.current = { undo, redo, removeSelected, mutateSelected };
  useEffect(() => {
    const onKey = (e) => {
      if (document.querySelector(".adm-dialog-scrim")) return; // a dialog owns the keyboard
      const tag = (e.target.tagName || "").toLowerCase();
      const typing = tag === "input" || tag === "textarea" || tag === "select" || e.target.isContentEditable;
      const a = keyActions.current;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !typing) {
        e.preventDefault();
        if (e.shiftKey) a.redo();
        else a.undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y" && !typing) {
        e.preventDefault();
        a.redo();
        return;
      }
      if (typing) return;
      if ((e.key === "Delete" || e.key === "Backspace") && idRef.current) {
        e.preventDefault();
        a.removeSelected();
      }
      if (e.key === "Escape") setSelectedId(null);
      if (idRef.current && ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        a.mutateSelected((el) => ({ ...el, x: el.x + dx, y: el.y + dy }));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // ── unsaved-changes guard + screen width ───────────────────
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 899px)");
    const on = () => setNarrow(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  // Lock page scroll behind the full-screen editor.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // ── fit to stage ───────────────────────────────────────────
  const fit = useCallback(() => {
    const el = stageRef.current;
    if (!el) return;
    const s = Math.min((el.clientWidth - 80) / cw, (el.clientHeight - 80) / ch, 1);
    setScale(Math.max(0.15, Math.round(s * 100) / 100));
  }, [cw, ch]);

  useEffect(() => {
    fit();
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [fit, narrow]);

  // ── pointer interactions ───────────────────────────────────
  // History is recorded on the first real movement, so a plain click to
  // select something doesn't create an undo step.
  const drag = (e, onMove) => {
    const sx = e.clientX;
    const sy = e.clientY;
    let started = false;
    const move = (ev) => {
      if (!started) {
        if (Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) < 2) return;
        started = true;
        pushPast(true);
      }
      onMove(ev, ev.clientX - sx, ev.clientY - sy);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const startMove = (e, el) => {
    e.stopPropagation();
    setSelectedId(el.id);
    if (preview || el.locked) return;
    const ox = el.x;
    const oy = el.y;
    drag(e, (_ev, dx, dy) => updateEl(el.id, { x: Math.round(ox + dx / scale), y: Math.round(oy + dy / scale) }));
  };

  const startResize = (e, el, hx, hy) => {
    if (preview || el.locked) return;
    e.stopPropagation();
    e.preventDefault();
    const w0 = el.w;
    const h0 = el.h;
    const cx0 = el.x + el.w / 2;
    const cy0 = el.y + el.h / 2;
    const rad = ((el.rotation || 0) * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const MIN = 16;
    drag(e, (_ev, dx, dy) => {
      // project the screen delta into the element's local axes
      const dlx = (dx * cos + dy * sin) / scale;
      const dly = (-dx * sin + dy * cos) / scale;
      const nw = hx !== 0 ? Math.max(MIN, w0 + hx * dlx) : w0;
      const nh = hy !== 0 ? Math.max(MIN, h0 + hy * dly) : h0;
      // the centre shifts by half the changed edges, local space → screen
      const lcx = (hx * (nw - w0)) / 2;
      const lcy = (hy * (nh - h0)) / 2;
      const scx = cx0 + lcx * cos - lcy * sin;
      const scy = cy0 + lcx * sin + lcy * cos;
      updateEl(el.id, { w: Math.round(nw), h: Math.round(nh), x: Math.round(scx - nw / 2), y: Math.round(scy - nh / 2) });
    });
  };

  const startRotate = (e, el) => {
    if (preview || el.locked) return;
    e.stopPropagation();
    e.preventDefault();
    const rect = paperRef.current.getBoundingClientRect();
    const cx = rect.left + (el.x + el.w / 2) * scale;
    const cy = rect.top + (el.y + el.h / 2) * scale;
    drag(e, (ev) => {
      let ang = (Math.atan2(ev.clientY - cy, ev.clientX - cx) * 180) / Math.PI + 90;
      if (ev.shiftKey) ang = Math.round(ang / 15) * 15; // snap
      updateEl(el.id, { rotation: Math.round(ang) });
    });
  };

  // ── images → data URLs (survive save/reload) ───────────────
  async function fileToDataUrl(file, maxDim = 1000) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((res, rej) => {
        const i = new Image();
        i.onload = () => res(i);
        i.onerror = () => rej(new Error("That file isn't an image this browser can open."));
        i.src = url;
      });
      const s = Math.min(1, maxDim / Math.max(img.width, img.height));
      const cv = document.createElement("canvas");
      cv.width = Math.max(1, Math.round(img.width * s));
      cv.height = Math.max(1, Math.round(img.height * s));
      cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
      return cv.toDataURL("image/png");
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  const onUpload = async (file) => {
    if (!file) return;
    try {
      const dataUrl = await fileToDataUrl(file);
      if (idRef.current && selected?.type === "image") {
        mutateSelected((el) => ({ ...el, src: dataUrl }));
      } else {
        const img = makeElement("image", { x: Math.round(cw / 2 - 120), y: Math.round(ch / 2 - 70), src: dataUrl, name: file.name || "Image" });
        setAndPush((d) => ({ ...d, elements: [...d.elements, img] }), true);
        setSelectedId(img.id);
      }
      setPreview(false);
    } catch (err) {
      toast("Could not add the image: " + (err?.message || err), "error");
    }
  };

  const setCanvas = (patch) => setAndPush((d) => ({ ...d, canvas: { ...d.canvas, ...patch } }));
  const setFrame = (patch) => setAndPush((d) => ({ ...d, canvas: { ...d.canvas, frame: { ...(d.canvas.frame || {}), ...patch } } }));
  const setBg = (patch) => setAndPush((d) => ({ ...d, canvas: { ...d.canvas, background: { ...(d.canvas.background || {}), ...patch } } }));

  const onBgUpload = async (file) => {
    if (!file) return;
    try {
      setBg({ type: "image", src: await fileToDataUrl(file, 2000) });
    } catch (err) {
      toast("Could not use that image: " + (err?.message || err), "error");
    }
  };

  // ── save / export / leave ──────────────────────────────────
  async function save() {
    if (!onSave || saving) return;
    setSaving(true);
    const snapshot = clone(design);
    const res = (await onSave(snapshot)) || {};
    setSaving(false);
    if (res.error) {
      toast("Not saved: " + (res.error.message || res.error), "error");
      return;
    }
    setSavedJson(JSON.stringify(snapshot));
    toast("Design saved. Students see it on their next certificate view.");
  }

  async function runExport(type) {
    const fn = type === "png" ? onExportPNG : onExportPDF;
    if (!fn) return;
    setExporting(type);
    try {
      await fn(clone(design));
    } catch (err) {
      toast(`Could not export ${type.toUpperCase()}: ${err?.message || err}`, "error");
    }
    setExporting(null);
  }

  const leave = () => (dirty ? setConfirmLeave(true) : onBack());

  const sample = useMemo(() => {
    const s = {};
    BINDINGS.forEach((b) => (s[b.key] = b.sample));
    return s;
  }, []);

  // ── render ─────────────────────────────────────────────────
  if (narrow) {
    return (
      <div className="de-root de-narrow">
        <div className="de-narrow-card">
          <h2>Open the designer on a larger screen</h2>
          <p>Placing and resizing elements needs a screen at least 900 pixels wide, like a laptop or a tablet held sideways.</p>
          <button type="button" className="adm-btn" onClick={onBack}>Back to designs</button>
        </div>
      </div>
    );
  }

  return (
    <div className="de-root" role="application" aria-label={`${title} editor`}>
      {/* Top bar */}
      <header className="de-bar">
        <div className="de-bar-group">
          <button type="button" className="adm-btn adm-btn-ghost" onClick={leave}>
            <Icon name="chevronRight" size={15} style={{ transform: "rotate(180deg)" }} /> Designs
          </button>
          <div className="de-title">
            <span className="de-title-text">{title}</span>
            <span className={`de-status${dirty ? " de-status-dirty" : ""}`}>{dirty ? "Unsaved changes" : "All changes saved"}</span>
          </div>
        </div>

        <div className="de-bar-group" role="group" aria-label="Add">
          <button type="button" className="de-tool" onClick={() => addElement("text")}><Icon name="type" size={15} /> Text</button>
          <label className="de-tool">
            <Icon name="image" size={15} /> Image
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => { onUpload(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
          <button type="button" className="de-tool" onClick={() => addElement("shape")}><Icon name="square" size={15} /> Shape</button>
          {kind === "poster" && (
            <button type="button" className="de-tool" onClick={() => addElement("certificate")}><Icon name="award" size={15} /> Certificate</button>
          )}
        </div>

        <div className="de-bar-group">
          <button type="button" className="de-icon" onClick={undo} disabled={!past.length} aria-label="Undo" title="Undo (Ctrl+Z)"><Icon name="undo" size={16} /></button>
          <button type="button" className="de-icon" onClick={redo} disabled={!future.length} aria-label="Redo" title="Redo (Ctrl+Y)"><Icon name="redo" size={16} /></button>
          <span className="de-sep" />
          <button type="button" className="de-icon" onClick={() => setScale((s) => Math.max(0.15, +(s - 0.1).toFixed(2)))} aria-label="Zoom out"><Icon name="minus" size={16} /></button>
          <button type="button" className="de-zoom" onClick={fit} title="Fit to screen">{Math.round(scale * 100)}%</button>
          <button type="button" className="de-icon" onClick={() => setScale((s) => Math.min(2, +(s + 0.1).toFixed(2)))} aria-label="Zoom in"><Icon name="plus" size={16} /></button>
          <span className="de-sep" />
          <button type="button" className={`de-tool${preview ? " de-tool-on" : ""}`} aria-pressed={preview} onClick={() => { setPreview((p) => !p); setSelectedId(null); }}>
            <Icon name="eye" size={15} /> Preview
          </button>
          <button type="button" className="de-tool" onClick={() => runExport("png")} disabled={!!exporting}>
            <Icon name="download" size={15} /> {exporting === "png" ? "Exporting…" : "PNG"}
          </button>
          <button type="button" className="de-tool" onClick={() => runExport("pdf")} disabled={!!exporting}>
            <Icon name="download" size={15} /> {exporting === "pdf" ? "Exporting…" : "PDF"}
          </button>
          <button type="button" className="adm-btn adm-btn-primary" onClick={save} disabled={saving || !dirty}>
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </header>

      <div className="de-body">
        {/* Layers */}
        <aside className="de-side de-layers" aria-label="Layers">
          <div className="de-side-head">Layers <span className="de-count">{design.elements.length}</span></div>
          <ul className="de-layer-list">
            {[...design.elements].reverse().map((el) => (
              <li key={el.id} className={`de-layer${el.id === selectedId ? " de-layer-on" : ""}${el.hidden ? " de-layer-hidden" : ""}`}>
                <button type="button" className="de-layer-name" onClick={() => { setSelectedId(el.id); setPreview(false); }} aria-pressed={el.id === selectedId}>
                  <Icon name={iconFor(el.type)} size={14} />
                  <span>{el.name || el.type}</span>
                  {el.mode === "variable" && <span className="de-var-dot" title="Uses student or course fields" />}
                </button>
                <button type="button" className="de-mini" onClick={() => toggleLayer(el.id, "hidden")} aria-label={el.hidden ? `Show ${el.name}` : `Hide ${el.name}`} title={el.hidden ? "Show" : "Hide"}>
                  <Icon name={el.hidden ? "eyeOff" : "eye"} size={14} />
                </button>
                <button type="button" className={`de-mini${el.locked ? " de-mini-on" : ""}`} onClick={() => toggleLayer(el.id, "locked")} aria-label={el.locked ? `Unlock ${el.name}` : `Lock ${el.name}`} title={el.locked ? "Unlock" : "Lock position"}>
                  <Icon name={el.locked ? "lock" : "unlock"} size={14} />
                </button>
              </li>
            ))}
          </ul>
          {!design.elements.length && <div className="de-empty">Nothing here yet. Add text, an image or a shape from the top bar.</div>}
        </aside>

        {/* Stage */}
        <main
          className="de-stage"
          ref={stageRef}
          onPointerDown={(e) => {
            if (e.target === e.currentTarget || e.target === paperRef.current) setSelectedId(null);
          }}
        >
          <div ref={paperRef} className="de-paper" style={{ width: cw * scale, height: ch * scale }}>
            <div className="de-paper-art">
              <DesignRenderer design={design} data={sample} width={cw * scale} showPlaceholders={!preview} certDesign={certDesign} />
            </div>

            {!preview &&
              design.elements.map((el) =>
                el.hidden ? null : (
                  <div
                    key={el.id}
                    className={`de-hit${el.id === selectedId ? " de-hit-on" : ""}${el.locked ? " de-hit-locked" : ""}`}
                    onPointerDown={(e) => startMove(e, el)}
                    style={{
                      left: el.x * scale,
                      top: el.y * scale,
                      width: el.w * scale,
                      height: el.h * scale,
                      transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
                    }}
                  >
                    {el.id === selectedId && !el.locked && (
                      <>
                        {HANDLES.map(([hx, hy]) => (
                          <span
                            key={`${hx},${hy}`}
                            className="de-handle"
                            onPointerDown={(e) => startResize(e, el, hx, hy)}
                            style={{ left: `${(hx + 1) * 50}%`, top: `${(hy + 1) * 50}%`, cursor: cursorFor(hx, hy) }}
                          />
                        ))}
                        <span className="de-rotate" onPointerDown={(e) => startRotate(e, el)} title="Drag to rotate (Shift snaps to 15°)" />
                      </>
                    )}
                  </div>
                )
              )}
          </div>
          {preview && <div className="de-preview-note">Preview with sample student data</div>}
        </main>

        {/* Properties */}
        <aside className="de-side de-props" aria-label={selected ? "Element properties" : "Page settings"}>
          <div className="de-side-head">{selected ? "Element" : "Page"}</div>
          <div className="de-props-body">
            {selected ? (
              <PropPanel
                key={selected.id}
                el={selected}
                onChange={(patch) => mutateSelected((e) => ({ ...e, ...patch }))}
                onStyle={(patch) => mutateSelected((e) => ({ ...e, style: { ...(e.style || {}), ...patch } }))}
                onDelete={removeSelected}
                onDuplicate={duplicateSelected}
                onReorder={(dir) => reorder(selected.id, dir)}
                onUpload={onUpload}
              />
            ) : (
              <CanvasPanel design={design} kind={kind} setCanvas={setCanvas} setBg={setBg} setFrame={setFrame} onBgUpload={onBgUpload} />
            )}
          </div>
        </aside>
      </div>

      {confirmLeave && (
        <Dialog
          title="Leave without saving?"
          onClose={() => setConfirmLeave(false)}
          footer={
            <>
              <button type="button" className="adm-btn adm-btn-ghost" onClick={() => setConfirmLeave(false)}>Keep editing</button>
              <button type="button" className="adm-btn adm-btn-danger" onClick={onBack}>Discard changes</button>
            </>
          }
        >
          <p>Your changes to <strong>{title}</strong> haven't been saved. If you leave now they'll be lost.</p>
        </Dialog>
      )}
      {toastNode}
    </div>
  );
}

const HANDLES = [
  [-1, -1], [0, -1], [1, -1],
  [-1, 0], [1, 0],
  [-1, 1], [0, 1], [1, 1],
];

function clone(v) {
  return JSON.parse(JSON.stringify(v));
}

function defaultFor(kind) {
  // supplied by the caller normally; safe empty fallback
  return { canvas: kind === "poster" ? { ...POSTER_CANVAS } : { ...CERT_CANVAS }, elements: [] };
}

function iconFor(t) {
  return t === "text" ? "type" : t === "image" ? "image" : t === "shape" ? "square" : t === "certificate" ? "award" : "square";
}

function cursorFor(hx, hy) {
  if (hx === hy && hx !== 0) return "nwse-resize";
  if (hx === -hy && hx !== 0) return "nesw-resize";
  if (hy !== 0) return "ns-resize";
  return "ew-resize";
}

function toHex(c, fallback = "#FF6B2B") {
  if (!c) return fallback;
  if (c.startsWith("#")) return c.length === 4 ? "#" + [1, 2, 3].map((i) => c[i] + c[i]).join("") : c.slice(0, 7);
  const m = c.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (m) return "#" + [1, 2, 3].map((i) => (+m[i]).toString(16).padStart(2, "0")).join("");
  return fallback;
}

const fontLabel = (f) => f.split(",")[0].replace(/'/g, "");

// ── small form pieces ────────────────────────────────────────

function Section({ title, children }) {
  return (
    <section className="de-section">
      {title && <h3 className="de-section-title">{title}</h3>}
      {children}
    </section>
  );
}

function Num({ label, value, onChange, step = 1, min, max }) {
  return (
    <label className="de-num">
      <span>{label}</span>
      <input
        className="adm-input"
        type="number"
        step={step}
        min={min}
        max={max}
        value={Number.isFinite(value) ? (step < 1 ? value : Math.round(value)) : 0}
        onChange={(e) => onChange(e.target.value === "" ? 0 : +e.target.value)}
      />
    </label>
  );
}

function ColorField({ label, value, onChange, fallback }) {
  const hex = toHex(value, fallback);
  return (
    <label className="de-color">
      <span>{label}</span>
      <span className="de-color-ctrl">
        <input type="color" value={hex} onChange={(e) => onChange(e.target.value)} aria-label={`${label} colour`} />
        <code>{hex.toUpperCase()}</code>
      </span>
    </label>
  );
}

function Seg({ value, options, onChange, label }) {
  return (
    <div className="adm-segment de-seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          className={`adm-segment-btn${o.value === value ? " adm-segment-btn-active" : ""}`}
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

// ── page (canvas) settings ───────────────────────────────────
function CanvasPanel({ design, kind, setCanvas, setBg, setFrame, onBgUpload }) {
  const bg = design.canvas.background || {};
  const fr = design.canvas.frame || {};
  const preset = kind === "poster" ? POSTER_CANVAS : CERT_CANVAS;
  const isPreset = design.canvas.width === preset.width && design.canvas.height === preset.height;

  return (
    <>
      <p className="de-hint">Click anything on the page to edit it. These settings change the paper itself.</p>

      <Section title="Size">
        <div className="de-grid2">
          <Num label="Width" value={design.canvas.width} min={100} onChange={(v) => setCanvas({ width: Math.max(100, v) })} />
          <Num label="Height" value={design.canvas.height} min={100} onChange={(v) => setCanvas({ height: Math.max(100, v) })} />
        </div>
        {!isPreset && (
          <button type="button" className="de-link" onClick={() => setCanvas({ width: preset.width, height: preset.height })}>
            Reset to {kind === "poster" ? "4:5 portrait" : "A4 landscape"} ({preset.width} × {preset.height})
          </button>
        )}
      </Section>

      <Section title="Background">
        <Seg
          label="Background type"
          value={bg.type === "image" ? "image" : "color"}
          onChange={(v) => setBg({ type: v })}
          options={[{ value: "color", label: "Colour" }, { value: "image", label: "Image" }]}
        />
        {bg.type === "image" ? (
          <div className="de-row">
            <label className="adm-btn de-upload">
              {bg.src ? "Replace image" : "Upload image"}
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => { onBgUpload(e.target.files?.[0]); e.target.value = ""; }} />
            </label>
            {bg.src && <img src={bg.src} alt="" className="de-thumb" />}
          </div>
        ) : (
          <ColorField label="Colour" value={bg.color} fallback="#0A0E16" onChange={(c) => setBg({ color: c })} />
        )}
      </Section>

      <Section title="Border">
        <ColorField label="Colour" value={fr.color} onChange={(c) => setFrame({ color: c })} />
        <div className="de-grid2">
          <Num label="Thickness" value={fr.width ?? 3} min={0} onChange={(v) => setFrame({ width: Math.max(0, v) })} />
          <Num label="Inset" value={fr.inset ?? 18} min={0} onChange={(v) => setFrame({ inset: Math.max(0, v) })} />
        </div>
        <label className="adm-check de-check">
          <input type="checkbox" checked={!!fr.innerColor} onChange={(e) => setFrame({ innerColor: e.target.checked ? toHex(fr.color) : "" })} />
          Second, inner line
        </label>
        {!!fr.innerColor && <ColorField label="Inner line" value={fr.innerColor} onChange={(c) => setFrame({ innerColor: c })} />}
      </Section>
    </>
  );
}

// ── element properties ───────────────────────────────────────
function PropPanel({ el, onChange, onStyle, onDelete, onDuplicate, onReorder, onUpload }) {
  const s = el.style || {};
  const textRef = useRef(null);

  const insertField = (key) => {
    if (!key) return;
    const token = `{${key}}`;
    const ta = textRef.current;
    const text = el.text || "";
    if (ta && document.activeElement === ta) {
      const a = ta.selectionStart;
      const b = ta.selectionEnd;
      onChange({ text: text.slice(0, a) + token + text.slice(b), mode: "variable" });
    } else {
      onChange({ text: text + token, mode: "variable" });
    }
  };

  return (
    <>
      <label className="de-name">
        <span className="sr-only">Layer name</span>
        <input className="adm-input" value={el.name || ""} onChange={(e) => onChange({ name: e.target.value })} />
      </label>
      {el.locked && <p className="de-hint de-hint-warn">This layer is locked in place. Unlock it in the layer list to move it on the page.</p>}

      {el.type === "text" && (
        <Section title="Text">
          <Seg
            label="Content type"
            value={el.mode === "variable" ? "variable" : "fixed"}
            onChange={(v) => onChange({ mode: v })}
            options={[{ value: "fixed", label: "Same for everyone" }, { value: "variable", label: "Uses fields" }]}
          />
          <textarea
            ref={textRef}
            className="adm-textarea"
            rows={3}
            value={el.text || ""}
            onChange={(e) => onChange({ text: e.target.value })}
            placeholder={el.mode === "variable" ? "e.g. Awarded to {student_name}" : "Text"}
          />
          <select className="adm-select" value="" onChange={(e) => insertField(e.target.value)} aria-label="Insert a field">
            <option value="">Insert a field…</option>
            {["Student", "Course", "Certificate", "Organization"].map((g) => (
              <optgroup key={g} label={g}>
                {BINDINGS.filter((b) => b.group === g).map((b) => (
                  <option key={b.key} value={b.key}>{b.label}</option>
                ))}
              </optgroup>
            ))}
          </select>
          {el.mode === "variable" && <p className="de-hint">Fields like {"{student_name}"} are filled in for each student. Preview shows sample values.</p>}
        </Section>
      )}

      {el.type === "text" && (
        <Section title="Style">
          <label className="de-num de-wide">
            <span>Font</span>
            <select className="adm-select" value={s.fontFamily} onChange={(e) => onStyle({ fontFamily: e.target.value })}>
              {FONT_CHOICES.map((f) => <option key={f} value={f}>{fontLabel(f)}</option>)}
            </select>
          </label>
          <div className="de-grid2">
            <Num label="Size" value={s.fontSize || 24} min={4} onChange={(v) => onStyle({ fontSize: Math.max(4, v) })} />
            <label className="de-num">
              <span>Weight</span>
              <select className="adm-select" value={s.fontWeight || 400} onChange={(e) => onStyle({ fontWeight: +e.target.value })}>
                {[300, 400, 500, 600, 700, 800, 900].map((w) => <option key={w} value={w}>{w}</option>)}
              </select>
            </label>
            <Num label="Letter spacing" value={s.letterSpacing || 0} onChange={(v) => onStyle({ letterSpacing: v })} />
            <Num label="Line height" value={s.lineHeight || 1.2} step={0.1} min={0.5} onChange={(v) => onStyle({ lineHeight: v })} />
          </div>
          <Seg
            label="Alignment"
            value={s.align || "center"}
            onChange={(v) => onStyle({ align: v })}
            options={[{ value: "left", label: "Left" }, { value: "center", label: "Centre" }, { value: "right", label: "Right" }]}
          />
          <ColorField label="Colour" value={s.color} fallback="#FFFFFF" onChange={(c) => onStyle({ color: c })} />
          <div className="de-checks">
            <label className="adm-check de-check"><input type="checkbox" checked={!!s.italic} onChange={(e) => onStyle({ italic: e.target.checked })} /> Italic</label>
            <label className="adm-check de-check"><input type="checkbox" checked={!!s.uppercase} onChange={(e) => onStyle({ uppercase: e.target.checked })} /> Capitals</label>
            <label className="adm-check de-check"><input type="checkbox" checked={!!s.shadow} onChange={(e) => onStyle({ shadow: e.target.checked })} /> Shadow</label>
          </div>
        </Section>
      )}

      {el.type === "image" && (
        <Section title="Image">
          <div className="de-row">
            <label className="adm-btn de-upload">
              {el.src ? "Replace image" : "Upload image"}
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => { onUpload(e.target.files?.[0]); e.target.value = ""; }} />
            </label>
            {el.src && <img src={el.src} alt="" className="de-thumb" />}
          </div>
          {!el.src && <p className="de-hint">Upload a logo or signature. PNGs with a transparent background work best.</p>}
          <label className="de-num de-wide">
            <span>Fit</span>
            <select className="adm-select" value={el.fit || "contain"} onChange={(e) => onChange({ fit: e.target.value })}>
              <option value="contain">Fit inside the box</option>
              <option value="cover">Fill the box (crop)</option>
              <option value="fill">Stretch</option>
            </select>
          </label>
        </Section>
      )}

      {el.type === "shape" && (
        <Section title="Shape">
          <Seg
            label="Shape"
            value={el.shape || "rect"}
            onChange={(v) => onChange({ shape: v })}
            options={[{ value: "rect", label: "Box" }, { value: "ellipse", label: "Ellipse" }, { value: "line", label: "Line" }]}
          />
          <ColorField label="Fill" value={el.fill} onChange={(c) => onChange({ fill: c })} />
          <ColorField label="Outline" value={el.stroke} onChange={(c) => onChange({ stroke: c })} />
          <div className="de-grid2">
            <Num label="Outline width" value={el.strokeWidth || 0} min={0} onChange={(v) => onChange({ strokeWidth: Math.max(0, v) })} />
            <Num label="Corner radius" value={el.radius || 0} min={0} onChange={(v) => onChange({ radius: Math.max(0, v) })} />
          </div>
        </Section>
      )}

      {el.type === "certificate" && (
        <Section title="Certificate">
          <p className="de-hint">Shows the student's own certificate inside the poster. Place and size it here, or delete it for a poster without one.</p>
        </Section>
      )}

      <Section title="Position">
        <div className="de-grid2">
          <Num label="X" value={el.x} onChange={(v) => onChange({ x: v })} />
          <Num label="Y" value={el.y} onChange={(v) => onChange({ y: v })} />
          <Num label="Width" value={el.w} min={1} onChange={(v) => onChange({ w: Math.max(1, v) })} />
          <Num label="Height" value={el.h} min={1} onChange={(v) => onChange({ h: Math.max(1, v) })} />
          <Num label="Rotation" value={el.rotation || 0} onChange={(v) => onChange({ rotation: v })} />
          <Num label="Opacity %" value={Math.round((el.opacity ?? 1) * 100)} min={0} max={100} onChange={(v) => onChange({ opacity: Math.min(100, Math.max(0, v)) / 100 })} />
        </div>
      </Section>

      <Section>
        <div className="de-actions">
          <button type="button" className="adm-btn" onClick={() => onReorder("up")}>Bring forward</button>
          <button type="button" className="adm-btn" onClick={() => onReorder("down")}>Send backward</button>
          <button type="button" className="adm-btn" onClick={onDuplicate}>Duplicate</button>
          <button type="button" className="adm-btn adm-btn-danger" onClick={onDelete}>Delete</button>
        </div>
      </Section>
    </>
  );
}
