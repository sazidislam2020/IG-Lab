import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../../lib/supabase";
import { money, fmtDate } from "../../../lib/billing";
import { Panel, Button, Badge, Dialog, Field, Switch, EmptyState, Skeleton } from "../../../components/admin/ui";

const blank = {
  code: "",
  description: "",
  type: "percent",
  percent_off: "20",
  amount_off_bdt: "",
  amount_off_usd: "",
  plan_ids: [],
  allow_custom: true,
  intervals: [],
  starts_at: "",
  ends_at: "",
  max_uses: "",
  max_uses_per_user: "1",
  is_active: true,
};

const toLocal = (d) => (d ? new Date(d).toISOString().slice(0, 10) : "");

function describe(c) {
  const off = c.percent_off ? `${Number(c.percent_off)}% off` : [c.amount_off_bdt && `${money(c.amount_off_bdt, "BDT")} off`, c.amount_off_usd && `${money(c.amount_off_usd, "USD")} off`].filter(Boolean).join(" / ");
  return off;
}

export default function CouponsTab({ catalog, showToast }) {
  const [rows, setRows] = useState(null);
  const [uses, setUses] = useState({});
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    const [c, r] = await Promise.all([
      supabase.from("coupons").select("*").order("created_at", { ascending: false }),
      supabase.from("coupon_redemptions").select("coupon_id"),
    ]);
    if (c.error) showToast(c.error.message, "error");
    const n = {};
    for (const x of r.data || []) n[x.coupon_id] = (n[x.coupon_id] || 0) + 1;
    setUses(n);
    setRows(c.data || []);
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  async function toggle(c, v) {
    const { error } = await supabase.from("coupons").update({ is_active: v }).eq("id", c.id);
    if (error) return showToast(error.message, "error");
    showToast(v ? `${c.code} works again` : `${c.code} switched off`);
    load();
  }

  const planName = (id) => catalog.plans.find((p) => p.id === id)?.name || "removed plan";

  return (
    <>
      <Panel title="Coupons" action={<Button variant="primary" onClick={() => setEditing({ ...blank })}>New coupon</Button>} bodyClassName="">
        {rows === null ? (
          <div style={{ padding: 16 }}><Skeleton height={100} /></div>
        ) : rows.length === 0 ? (
          <EmptyState title="No coupons yet">Make one for a launch, a partner school or a win-back email.</EmptyState>
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead><tr><th>Code</th><th>Discount</th><th>Works on</th><th>Used</th><th>Dates</th><th>On</th><th /></tr></thead>
              <tbody>
                {rows.map((c) => {
                  const expired = c.ends_at && new Date(c.ends_at) < new Date();
                  return (
                    <tr key={c.id}>
                      <td className="adm-cell-primary" data-label="Code">
                        <span className="adm-person-name st-pay-mono">{c.code}</span> {expired && <Badge tone="danger">Expired</Badge>}
                        {c.description && <div className="adm-cell-muted sub-note">{c.description}</div>}
                      </td>
                      <td data-label="Discount">{describe(c)}</td>
                      <td data-label="Works on" className="adm-cell-muted sub-note">
                        {c.plan_ids?.length ? c.plan_ids.map(planName).join(", ") : "All plans"}
                        {c.allow_custom ? ", custom packages" : ""}
                        {c.intervals?.length === 1 ? (c.intervals[0] === "year" ? ", yearly only" : ", monthly only") : ""}
                      </td>
                      <td data-label="Used" className="tv-num">{uses[c.id] || 0}{c.max_uses ? ` of ${c.max_uses}` : ""}</td>
                      <td data-label="Dates" className="adm-cell-muted">{c.starts_at ? fmtDate(c.starts_at) : "Now"} → {c.ends_at ? fmtDate(c.ends_at) : "no end"}</td>
                      <td data-label="On"><Switch checked={c.is_active} onChange={(v) => toggle(c, v)} label={`${c.code} on`} hideLabel /></td>
                      <td className="adm-cell-right"><Button variant="ghost" onClick={() => setEditing(c)}>Edit</Button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      {editing && (
        <CouponDialog
          coupon={editing}
          used={editing.id ? uses[editing.id] || 0 : 0}
          catalog={catalog}
          onClose={() => setEditing(null)}
          onSaved={(m) => {
            setEditing(null);
            showToast(m);
            load();
          }}
          showToast={showToast}
        />
      )}
    </>
  );
}

function CouponDialog({ coupon, used, catalog, onClose, onSaved, showToast }) {
  const isNew = !coupon.id;
  const [sure, setSure] = useState(false);
  const [c, setC] = useState(() =>
    isNew
      ? { ...coupon }
      : {
          ...coupon,
          type: coupon.percent_off ? "percent" : "amount",
          percent_off: coupon.percent_off ?? "",
          amount_off_bdt: coupon.amount_off_bdt ?? "",
          amount_off_usd: coupon.amount_off_usd ?? "",
          plan_ids: coupon.plan_ids || [],
          intervals: coupon.intervals || [],
          starts_at: toLocal(coupon.starts_at),
          ends_at: toLocal(coupon.ends_at),
          max_uses: coupon.max_uses ?? "",
          max_uses_per_user: String(coupon.max_uses_per_user ?? 1),
        },
  );
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setC((x) => ({ ...x, [k]: v }));
  const sellable = catalog.plans.filter((p) => ["single", "bundle"].includes(p.kind));

  async function save(e) {
    e.preventDefault();
    const code = c.code.trim().toUpperCase().replace(/\s+/g, "");
    if (!/^[A-Z0-9_-]{3,30}$/.test(code)) return showToast("Code: 3 to 30 letters, digits, - or _", "error");
    if (c.type === "percent" && !(Number(c.percent_off) > 0 && Number(c.percent_off) <= 100)) return showToast("Percent must be between 1 and 100", "error");
    if (c.type === "amount" && !c.amount_off_bdt && !c.amount_off_usd) return showToast("Give an amount in taka, USD or both", "error");
    setBusy(true);
    const row = {
      code,
      description: c.description.trim(),
      percent_off: c.type === "percent" ? Number(c.percent_off) : null,
      amount_off_bdt: c.type === "amount" && c.amount_off_bdt !== "" ? Number(c.amount_off_bdt) : null,
      amount_off_usd: c.type === "amount" && c.amount_off_usd !== "" ? Number(c.amount_off_usd) : null,
      plan_ids: c.plan_ids.length ? c.plan_ids : null,
      allow_custom: c.allow_custom,
      intervals: c.intervals.length === 1 ? c.intervals : null,
      starts_at: c.starts_at ? new Date(c.starts_at).toISOString() : null,
      ends_at: c.ends_at ? new Date(`${c.ends_at}T23:59:59`).toISOString() : null,
      max_uses: c.max_uses === "" ? null : Number(c.max_uses),
      max_uses_per_user: Math.max(1, Number(c.max_uses_per_user) || 1),
      is_active: c.is_active,
    };
    const { error } = isNew ? await supabase.from("coupons").insert(row) : await supabase.from("coupons").update(row).eq("id", coupon.id);
    setBusy(false);
    if (error) return showToast(error.message.includes("duplicate") || error.message.includes("unique") ? "That code already exists" : error.message, "error");
    onSaved(isNew ? `Coupon ${code} created` : `Coupon ${code} saved`);
  }

  // Only a coupon nobody has used can be deleted: deleting a used one would
  // also delete its redemption history. Used ones are switched off instead.
  async function remove() {
    if (!sure) return setSure(true);
    setBusy(true);
    const { error } = await supabase.from("coupons").delete().eq("id", coupon.id);
    setBusy(false);
    if (error) return showToast(error.message, "error");
    onSaved(`Coupon ${coupon.code} deleted`);
  }

  return (
    <Dialog
      title={isNew ? "New coupon" : `Edit ${coupon.code}`}
      onClose={onClose}
      width={620}
      footer={
        <>
          {!isNew && used === 0 && (
            <Button variant="danger" className="sub-left" onClick={remove} disabled={busy}>
              {sure ? "Yes, delete it" : "Delete"}
            </Button>
          )}
          {!isNew && used > 0 && <span className="adm-help sub-left">Used {used} time{used === 1 ? "" : "s"}, so it can't be deleted. Switch it off instead.</span>}
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <button type="submit" form="coupon-form" className="adm-btn adm-btn-primary" disabled={busy}>{busy ? "Saving…" : "Save coupon"}</button>
        </>
      }
    >
      <form id="coupon-form" className="sub-form" onSubmit={save}>
        <div className="sub-form-row">
          <Field label="Code" help="Members type this at checkout.">
            {(id) => <input id={id} className="adm-input st-pay-mono" value={c.code} onChange={(e) => set("code", e.target.value.toUpperCase())} placeholder="LAUNCH20" required />}
          </Field>
          <Field label="Note for admins">{(id) => <input id={id} className="adm-input" value={c.description} onChange={(e) => set("description", e.target.value)} placeholder="Facebook launch post" />}</Field>
        </div>
        <fieldset className="sub-fieldset">
          <legend className="adm-label">Discount</legend>
          <div className="sub-radios">
            <label className="sub-check"><input type="radio" name="ctype" checked={c.type === "percent"} onChange={() => set("type", "percent")} /> <span>Percent off</span></label>
            <label className="sub-check"><input type="radio" name="ctype" checked={c.type === "amount"} onChange={() => set("type", "amount")} /> <span>Fixed amount off</span></label>
          </div>
          {c.type === "percent" ? (
            <Field label="Percent off" help="100 makes it free: the plan starts at once, with no payment to check.">
              {(id) => <input id={id} type="number" min="1" max="100" className="adm-input" value={c.percent_off} onChange={(e) => set("percent_off", e.target.value)} />}
            </Field>
          ) : (
            <div className="sub-form-row">
              <Field label="Taka off">{(id) => <input id={id} type="number" min="0" className="adm-input" value={c.amount_off_bdt} onChange={(e) => set("amount_off_bdt", e.target.value)} />}</Field>
              <Field label="USD off">{(id) => <input id={id} type="number" min="0" step="0.01" className="adm-input" value={c.amount_off_usd} onChange={(e) => set("amount_off_usd", e.target.value)} />}</Field>
            </div>
          )}
        </fieldset>
        <fieldset className="sub-fieldset">
          <legend className="adm-label">Works on</legend>
          <p className="adm-help">Tick none to allow every plan.</p>
          <div className="sub-checks">
            {sellable.map((p) => (
              <label key={p.id} className="sub-check">
                <input type="checkbox" checked={c.plan_ids.includes(p.id)} onChange={() => set("plan_ids", c.plan_ids.includes(p.id) ? c.plan_ids.filter((x) => x !== p.id) : [...c.plan_ids, p.id])} />
                <span>{p.name}</span>
              </label>
            ))}
          </div>
          <div className="sub-switches">
            <Switch checked={c.allow_custom} onChange={(v) => set("allow_custom", v)} label="Custom packages" />
          </div>
          <Field label="Billing">
            {(id) => (
              <select id={id} className="adm-select" value={c.intervals.length === 1 ? c.intervals[0] : "any"} onChange={(e) => set("intervals", e.target.value === "any" ? [] : [e.target.value])}>
                <option value="any">Monthly and yearly</option>
                <option value="month">Monthly only</option>
                <option value="year">Yearly only</option>
              </select>
            )}
          </Field>
        </fieldset>
        <div className="sub-form-row sub-form-row-4">
          <Field label="From">{(id) => <input id={id} type="date" className="adm-input" value={c.starts_at} onChange={(e) => set("starts_at", e.target.value)} />}</Field>
          <Field label="Until">{(id) => <input id={id} type="date" className="adm-input" value={c.ends_at} onChange={(e) => set("ends_at", e.target.value)} />}</Field>
          <Field label="Uses in total">{(id) => <input id={id} type="number" min="1" className="adm-input" value={c.max_uses} onChange={(e) => set("max_uses", e.target.value)} placeholder="No limit" />}</Field>
          <Field label="Uses per member">{(id) => <input id={id} type="number" min="1" className="adm-input" value={c.max_uses_per_user} onChange={(e) => set("max_uses_per_user", e.target.value)} />}</Field>
        </div>
        <Switch checked={c.is_active} onChange={(v) => set("is_active", v)} label="Coupon is on" />
      </form>
    </Dialog>
  );
}
