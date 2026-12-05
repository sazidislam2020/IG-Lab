import { useState } from "react";
import { supabase } from "../../../lib/supabase";
import { money } from "../../../lib/billing";
import { Panel, Button, Badge, Dialog, Field, Switch } from "../../../components/admin/ui";
import LimitsEditor from "./LimitsEditor";

const KINDS = {
  free: "Free (everyone has it)",
  single: "Single feature",
  bundle: "Bundle",
  school: "School licence",
};

const blank = {
  slug: "",
  name: "",
  tagline: "",
  kind: "bundle",
  price_month_bdt: "",
  price_year_bdt: "",
  price_month_usd: "",
  price_year_usd: "",
  limits: {},
  highlight: "",
  accent_color: "#FF6B2B",
  is_public: true,
  is_active: true,
  sort_order: 50,
  features: [],
};

const num = (v) => (v === "" || v === null || v === undefined ? null : Number(v));

export default function PlansTab({ catalog, reload, showToast }) {
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const plans = catalog.plans;

  async function quickToggle(p, field, val) {
    const { error } = await supabase.from("billing_plans").update({ [field]: val, updated_at: new Date().toISOString() }).eq("id", p.id);
    if (error) return showToast(error.message, "error");
    showToast(`${p.name} ${field === "is_active" ? (val ? "is on sale" : "is off sale") : val ? "shows on the pricing page" : "is hidden from the pricing page"}`);
    reload();
  }

  async function remove() {
    const { error } = await supabase.from("billing_plans").delete().eq("id", deleting.id);
    setDeleting(null);
    if (error) return showToast(error.message, "error");
    showToast("Plan deleted. Members who bought it keep what they paid for.");
    reload();
  }

  return (
    <>
      <Panel
        title="Plans"
        action={<Button variant="primary" onClick={() => setEditing({ ...blank })}>New plan</Button>}
        bodyClassName=""
      >
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Plan</th>
                <th>Includes</th>
                <th className="adm-cell-right">Monthly</th>
                <th className="adm-cell-right">Yearly</th>
                <th>On sale</th>
                <th>On pricing page</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {plans.map((p) => (
                <tr key={p.id}>
                  <td className="adm-cell-primary" data-label="Plan">
                    <span className="sub-dot" style={{ background: p.accent_color }} aria-hidden="true" />
                    <span className="adm-person-name">{p.name}</span>{" "}
                    {p.highlight && <Badge tone="info">{p.highlight}</Badge>}
                    <div className="adm-cell-muted">{KINDS[p.kind]}</div>
                  </td>
                  <td data-label="Includes" className="sub-feat-cell">
                    {p.features.filter((k) => k !== "data_reader").map((k) => catalog.features.find((f) => f.key === k)?.name || k).join(", ") || "—"}
                  </td>
                  <td className="adm-cell-right tv-num" data-label="Monthly">
                    {p.kind === "free" ? "Free" : (
                      <>
                        {money(p.price_month_bdt, "BDT") || "—"}
                        {p.price_month_usd !== null && <div className="adm-cell-muted">{money(p.price_month_usd, "USD")}</div>}
                      </>
                    )}
                  </td>
                  <td className="adm-cell-right tv-num" data-label="Yearly">
                    {p.kind === "free" ? "" : (
                      <>
                        {money(p.price_year_bdt, "BDT") || "—"}
                        {p.price_year_usd !== null && <div className="adm-cell-muted">{money(p.price_year_usd, "USD")}</div>}
                      </>
                    )}
                  </td>
                  <td data-label="On sale">
                    <Switch checked={p.is_active} onChange={(v) => quickToggle(p, "is_active", v)} label={`${p.name} on sale`} hideLabel />
                  </td>
                  <td data-label="On pricing page">
                    <Switch checked={p.is_public} onChange={(v) => quickToggle(p, "is_public", v)} label={`${p.name} on the pricing page`} hideLabel />
                  </td>
                  <td className="adm-cell-right">
                    <Button variant="ghost" onClick={() => setEditing({ ...p, highlight: p.highlight || "" })}>Edit</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <p className="adm-help" style={{ marginTop: 8 }}>
        Members keep exactly what they bought: changing a plan's features or price applies to new purchases and renewals, not to terms already paid.
        To make a feature free for everyone, add it to the Free plan.
      </p>

      {editing && (
        <PlanDialog
          plan={editing}
          catalog={catalog}
          onClose={() => setEditing(null)}
          onSaved={(msg) => {
            setEditing(null);
            showToast(msg);
            reload();
          }}
          onDelete={editing.id && editing.kind !== "free" ? () => { setDeleting(editing); setEditing(null); } : null}
          showToast={showToast}
        />
      )}
      {deleting && (
        <Dialog
          title={`Delete ${deleting.name}?`}
          onClose={() => setDeleting(null)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setDeleting(null)}>Keep it</Button>
              <Button variant="danger" onClick={remove}>Delete plan</Button>
            </>
          }
        >
          <p>It disappears from the pricing page and can't be bought. Members who already have it keep it until their term ends. Turning off "On sale" does the same and can be undone.</p>
        </Dialog>
      )}
    </>
  );
}

function PlanDialog({ plan, catalog, onClose, onSaved, onDelete, showToast }) {
  const [p, setP] = useState({ ...plan, features: [...(plan.features || [])] });
  const [busy, setBusy] = useState(false);
  const isNew = !plan.id;
  const set = (k, v) => setP((x) => ({ ...x, [k]: v }));
  const months = Number(catalog.settings.yearly_months || 10);

  function toggleFeature(k) {
    set("features", p.features.includes(k) ? p.features.filter((x) => x !== k) : [...p.features, k]);
  }

  async function save(e) {
    e.preventDefault();
    if (!p.name.trim()) return showToast("Give the plan a name", "error");
    const slug = (p.slug || p.name).toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    if (!slug) return showToast("Give the plan a short code", "error");
    if (p.kind === "single" && p.features.length !== 1) return showToast("A single-feature plan has exactly one feature", "error");
    if (p.kind !== "free" && p.features.length === 0) return showToast("Pick at least one feature", "error");
    setBusy(true);
    const row = {
      slug,
      name: p.name.trim(),
      tagline: p.tagline.trim(),
      kind: p.kind,
      price_month_bdt: num(p.price_month_bdt),
      price_year_bdt: num(p.price_year_bdt),
      price_month_usd: num(p.price_month_usd),
      price_year_usd: num(p.price_year_usd),
      limits: p.limits || {},
      highlight: p.highlight.trim() || null,
      accent_color: p.accent_color,
      is_public: p.is_public,
      is_active: p.is_active,
      sort_order: Number(p.sort_order) || 0,
      updated_at: new Date().toISOString(),
    };
    const res = isNew
      ? await supabase.from("billing_plans").insert(row).select("id").single()
      : await supabase.from("billing_plans").update(row).eq("id", plan.id).select("id").single();
    if (res.error) {
      setBusy(false);
      return showToast(res.error.message.includes("duplicate") ? "Another plan already uses that short code" : res.error.message, "error");
    }
    const id = res.data.id;
    const before = plan.features || [];
    const add = p.features.filter((k) => !before.includes(k));
    const drop = before.filter((k) => !p.features.includes(k));
    if (add.length) {
      const { error } = await supabase.from("billing_plan_features").insert(add.map((k) => ({ plan_id: id, feature_key: k })));
      if (error) {
        setBusy(false);
        return showToast(error.message, "error");
      }
    }
    if (drop.length) {
      const { error } = await supabase.from("billing_plan_features").delete().eq("plan_id", id).in("feature_key", drop);
      if (error) {
        setBusy(false);
        return showToast(error.message, "error");
      }
    }
    setBusy(false);
    onSaved(isNew ? `${row.name} created` : `${row.name} saved`);
  }

  const priceField = (k, label, cur) => (
    <Field label={label}>
      {(id) => <input id={id} type="number" min="0" step={cur === "USD" ? "0.01" : "1"} className="adm-input" value={p[k] ?? ""} onChange={(e) => set(k, e.target.value)} placeholder="Not sold" />}
    </Field>
  );

  return (
    <Dialog
      title={isNew ? "New plan" : `Edit ${plan.name}`}
      onClose={onClose}
      width={720}
      footer={
        <>
          {onDelete && <Button variant="danger" onClick={onDelete} className="sub-left">Delete</Button>}
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <button type="submit" form="plan-form" className="adm-btn adm-btn-primary" disabled={busy}>{busy ? "Saving…" : "Save plan"}</button>
        </>
      }
    >
      <form id="plan-form" onSubmit={save} className="sub-form">
        <div className="sub-form-row">
          <Field label="Name">{(id) => <input id={id} className="adm-input" value={p.name} onChange={(e) => set("name", e.target.value)} required />}</Field>
          <Field label="Type">
            {(id) => (
              <select id={id} className="adm-select" value={p.kind} onChange={(e) => set("kind", e.target.value)} disabled={plan.kind === "free"}>
                {Object.entries(KINDS).filter(([k]) => k !== "free" || plan.kind === "free").map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            )}
          </Field>
        </div>
        <Field label="Short line under the name">{(id) => <input id={id} className="adm-input" value={p.tagline} onChange={(e) => set("tagline", e.target.value)} />}</Field>
        {isNew && (
          <Field label="Short code" help="Used in links, for example pro or all-access. Leave empty to make one from the name.">
            {(id) => <input id={id} className="adm-input" value={p.slug} onChange={(e) => set("slug", e.target.value)} />}
          </Field>
        )}

        {p.kind !== "free" && (
          <>
            <div className="sub-form-row sub-form-row-4">
              {priceField("price_month_bdt", "Monthly, taka", "BDT")}
              {priceField("price_year_bdt", "Yearly, taka", "BDT")}
              {priceField("price_month_usd", "Monthly, USD", "USD")}
              {priceField("price_year_usd", "Yearly, USD", "USD")}
            </div>
            <p className="adm-help">
              Leave a price empty to not offer it. Suggested yearly: {months} × monthly
              {p.price_month_bdt ? ` = ${money(Number(p.price_month_bdt) * months, "BDT")}` : ""}.{" "}
              {p.kind === "school" && "For school licences the yearly price is per seat."}
            </p>
          </>
        )}

        <fieldset className="sub-fieldset">
          <legend className="adm-label">Features</legend>
          <div className="sub-checks">
            {catalog.features.map((f) => (
              <label key={f.key} className="sub-check">
                <input type="checkbox" checked={p.features.includes(f.key)} onChange={() => toggleFeature(f.key)} />
                <span>{f.name}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="sub-fieldset">
          <legend className="adm-label">Limits</legend>
          <p className="adm-help">
            {p.kind === "free"
              ? "What everyone gets without a plan."
              : "Leave as \"from features\" to use each feature's own limits (set under Features and prices)."}
          </p>
          <LimitsEditor value={p.limits} onChange={(v) => set("limits", v)} unsetLabel={p.kind === "free" ? "No limit set" : "From features"} />
        </fieldset>

        <div className="sub-form-row">
          <Field label="Badge" help="Optional, for example Most popular.">{(id) => <input id={id} className="adm-input" value={p.highlight} onChange={(e) => set("highlight", e.target.value)} />}</Field>
          <Field label="Colour">{(id) => <input id={id} type="color" className="adm-input sub-color" value={p.accent_color} onChange={(e) => set("accent_color", e.target.value)} />}</Field>
          <Field label="Order" help="Lower shows first.">{(id) => <input id={id} type="number" className="adm-input" value={p.sort_order} onChange={(e) => set("sort_order", e.target.value)} />}</Field>
        </div>
        <div className="sub-switches">
          <Switch checked={p.is_active} onChange={(v) => set("is_active", v)} label="On sale" />
          <Switch checked={p.is_public} onChange={(v) => set("is_public", v)} label="Show on the pricing page" />
        </div>
      </form>
    </Dialog>
  );
}
