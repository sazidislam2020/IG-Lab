import { useState } from "react";
import { supabase } from "../../../lib/supabase";
import { money, customPrice, LIMIT_LABELS } from "../../../lib/billing";
import { Panel, Button, Dialog, Field, Switch, Badge } from "../../../components/admin/ui";
import LimitsEditor from "./LimitsEditor";

const num = (v) => (v === "" || v === null || v === undefined ? null : Number(v));

export default function FeaturesTab({ catalog, reload, showToast }) {
  const [editing, setEditing] = useState(null);
  return (
    <div className="sub-stack">
      <Panel title="Features and their prices" bodyClassName="">
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Feature</th>
                <th className="adm-cell-right">Custom package price a month</th>
                <th>In custom packages</th>
                <th>Limits it lifts</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {catalog.features.map((f) => (
                <tr key={f.key}>
                  <td className="adm-cell-primary" data-label="Feature">
                    <span className="adm-person-name">{f.name}</span> {!f.is_active && <Badge tone="danger">Off</Badge>}
                    <div className="adm-cell-muted sub-note">{f.description}</div>
                  </td>
                  <td className="adm-cell-right tv-num" data-label="Price a month">
                    {f.price_month_bdt === null ? "—" : money(f.price_month_bdt, "BDT")}
                    {f.price_month_usd !== null && <div className="adm-cell-muted">{money(f.price_month_usd, "USD")}</div>}
                  </td>
                  <td data-label="In custom packages">{f.custom_allowed ? <Badge tone="success">Yes</Badge> : <Badge>No</Badge>}</td>
                  <td data-label="Limits" className="adm-cell-muted sub-note">
                    {Object.entries(f.limits || {})
                      .map(([k, v]) => `${LIMIT_LABELS[k]?.label || k.replace(/_/g, " ")}: ${v === null ? "unlimited" : v}`)
                      .join(", ") || "—"}
                  </td>
                  <td className="adm-cell-right"><Button variant="ghost" onClick={() => setEditing(f)}>Edit</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <SettingsPanel catalog={catalog} reload={reload} showToast={showToast} />

      {editing && (
        <FeatureDialog
          feature={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            showToast("Feature saved");
            reload();
          }}
          showToast={showToast}
        />
      )}
    </div>
  );
}

function FeatureDialog({ feature, onClose, onSaved, showToast }) {
  const [f, setF] = useState({ ...feature });
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase
      .from("billing_features")
      .update({
        name: f.name.trim(),
        description: f.description.trim(),
        price_month_bdt: num(f.price_month_bdt),
        price_month_usd: num(f.price_month_usd),
        custom_allowed: f.custom_allowed,
        is_active: f.is_active,
        limits: f.limits || {},
      })
      .eq("key", feature.key);
    setBusy(false);
    if (error) return showToast(error.message, "error");
    onSaved();
  }
  return (
    <Dialog
      title={`Edit ${feature.name}`}
      onClose={onClose}
      width={620}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <button type="submit" form="feat-form" className="adm-btn adm-btn-primary" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
        </>
      }
    >
      <form id="feat-form" onSubmit={save} className="sub-form">
        <Field label="Name">{(id) => <input id={id} className="adm-input" value={f.name} onChange={(e) => set("name", e.target.value)} required />}</Field>
        <Field label="Description" help="Shown on the pricing page, the builder and upgrade prompts.">
          {(id) => <textarea id={id} className="adm-input" rows={2} value={f.description} onChange={(e) => set("description", e.target.value)} />}
        </Field>
        <div className="sub-form-row">
          <Field label="Price a month in custom packages, taka">
            {(id) => <input id={id} type="number" min="0" className="adm-input" value={f.price_month_bdt ?? ""} onChange={(e) => set("price_month_bdt", e.target.value)} placeholder="Not sold alone" />}
          </Field>
          <Field label="Price a month, USD">
            {(id) => <input id={id} type="number" min="0" step="0.01" className="adm-input" value={f.price_month_usd ?? ""} onChange={(e) => set("price_month_usd", e.target.value)} placeholder="Not sold alone" />}
          </Field>
        </div>
        <p className="adm-help">Single-feature plans have their own price under Plans. Keep these at or above those so bundles stay the better deal.</p>
        <div className="sub-switches">
          <Switch checked={f.custom_allowed} onChange={(v) => set("custom_allowed", v)} label="Can be picked in a custom package" />
          <Switch checked={f.is_active} onChange={(v) => set("is_active", v)} label="Feature is on" />
        </div>
        <fieldset className="sub-fieldset">
          <legend className="adm-label">Limits this feature lifts</legend>
          <p className="adm-help">Anyone who has this feature gets these limits instead of the Free plan's.</p>
          <LimitsEditor value={f.limits} onChange={(v) => set("limits", v)} unsetLabel="Doesn't change it" />
        </fieldset>
      </form>
    </Dialog>
  );
}

function SettingsPanel({ catalog, reload, showToast }) {
  const [s, setS] = useState({ ...catalog.settings });
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setS((x) => ({ ...x, [k]: v }));
  const preview = ["courses", "code_lab", "data_lab"].filter((k) => catalog.features.some((f) => f.key === k));
  const previewPrice = customPrice(preview, { ...catalog, settings: s }, "BDT", "month");
  const pro = catalog.plans.find((p) => p.slug === "pro");

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase
      .from("billing_settings")
      .update({
        custom_enabled: s.custom_enabled,
        discount_2: Number(s.discount_2),
        discount_3: Number(s.discount_3),
        discount_4: Number(s.discount_4),
        custom_min_bdt: Number(s.custom_min_bdt),
        custom_min_usd: Number(s.custom_min_usd),
        custom_max_features: Number(s.custom_max_features),
        yearly_months: Number(s.yearly_months),
        usd_enabled: s.usd_enabled,
        trial_enabled: s.trial_enabled,
        trial_days: Number(s.trial_days),
        trial_plan_id: s.trial_plan_id || null,
        grace_days: Number(s.grace_days),
        updated_at: new Date().toISOString(),
      })
      .eq("id", true);
    setBusy(false);
    if (error) return showToast(error.message, "error");
    showToast("Settings saved");
    reload();
  }

  const n = (k, label, help, step = "1") => (
    <Field label={label} help={help}>
      {(id) => <input id={id} type="number" min="0" step={step} className="adm-input" value={s[k] ?? ""} onChange={(e) => set(k, e.target.value)} />}
    </Field>
  );

  return (
    <form onSubmit={save}>
      <Panel
        title="Custom packages, trial and billing"
        action={<button type="submit" className="adm-btn adm-btn-primary" disabled={busy}>{busy ? "Saving…" : "Save settings"}</button>}
      >
        <div className="sub-settings">
          <section>
            <h3 className="sub-h3">Build your own package</h3>
            <Switch checked={s.custom_enabled} onChange={(v) => set("custom_enabled", v)} label="Members can build their own package" />
            <div className="sub-form-row sub-form-row-3">
              {n("discount_2", "2 features, % off")}
              {n("discount_3", "3 features, % off")}
              {n("discount_4", "4 or more, % off")}
            </div>
            <div className="sub-form-row sub-form-row-3">
              {n("custom_min_bdt", "Lowest price, taka")}
              {n("custom_min_usd", "Lowest price, USD", null, "0.01")}
              {n("custom_max_features", "Most features")}
            </div>
            {preview.length === 3 && (
              <p className="adm-help">
                Check: Courses + Code Lab + Data Lab as a custom package costs {money(previewPrice.total, "BDT")} a month
                {pro ? `; Pro is ${money(pro.price_month_bdt, "BDT")}. ${previewPrice.total > Number(pro.price_month_bdt) ? "Good, the bundle is the better deal." : "Careful: the custom package is now cheaper than Pro."}` : "."}
              </p>
            )}
          </section>
          <section>
            <h3 className="sub-h3">Free trial</h3>
            <Switch checked={s.trial_enabled} onChange={(v) => set("trial_enabled", v)} label="New members can start one free trial" />
            <div className="sub-form-row">
              {n("trial_days", "Trial length, days")}
              <Field label="Trial gives">
                {(id) => (
                  <select id={id} className="adm-select" value={s.trial_plan_id || ""} onChange={(e) => set("trial_plan_id", e.target.value)}>
                    {catalog.plans.filter((p) => p.kind !== "free").map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                )}
              </Field>
            </div>
            <h3 className="sub-h3">Billing</h3>
            <Switch checked={s.usd_enabled} onChange={(v) => set("usd_enabled", v)} label="Show prices and accept payment in US dollars" />
            <div className="sub-form-row">
              {n("yearly_months", "Yearly price = this many months", "10 means two months free.", "0.5")}
              {n("grace_days", "Days of access after a plan ends", "Time to renew before moving to Free.")}
            </div>
            <p className="adm-help">The USD payment method and account details are under Site settings → Payments.</p>
          </section>
        </div>
      </Panel>
    </form>
  );
}
