import { LIMIT_LABELS } from "../../../lib/billing";

// Edits a limits object: key absent = "not set here", null = unlimited, number = cap.
export default function LimitsEditor({ value, onChange, unsetLabel = "Not set here" }) {
  const v = value || {};
  function set(k, mode, n) {
    const next = { ...v };
    if (mode === "unset") delete next[k];
    else if (mode === "unlimited") next[k] = null;
    else next[k] = Math.max(0, parseInt(n, 10) || 0);
    onChange(next);
  }
  return (
    <div className="sub-limits">
      {Object.entries(LIMIT_LABELS).map(([k, l]) => {
        const mode = !(k in v) ? "unset" : v[k] === null ? "unlimited" : "number";
        return (
          <div key={k} className="sub-limit-row">
            <label className="adm-label" htmlFor={`lim-${k}`}>{l.label}</label>
            <div className="sub-limit-ctl">
              <select id={`lim-${k}`} className="adm-select" value={mode} onChange={(e) => set(k, e.target.value, v[k] ?? 0)}>
                <option value="unset">{unsetLabel}</option>
                <option value="unlimited">Unlimited</option>
                <option value="number">Up to…</option>
              </select>
              {mode === "number" && (
                <input
                  type="number"
                  min="0"
                  className="adm-input"
                  value={v[k]}
                  onChange={(e) => set(k, "number", e.target.value)}
                  aria-label={`${l.label}, maximum`}
                />
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
