import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../../lib/supabase";
import { money, fmtDate, planPrice } from "../../../lib/billing";
import { Panel, Button, Badge, Dialog, Field, EmptyState, Skeleton } from "../../../components/admin/ui";
import { displayName } from "../../../components/admin/format";

const inAYear = () => {
  const d = new Date();
  d.setFullYear(d.getFullYear() + 1);
  return d.toISOString().slice(0, 10);
};

export default function SchoolsTab({ catalog, showToast }) {
  const [rows, setRows] = useState(null);
  const [staff, setStaff] = useState([]);
  const [editing, setEditing] = useState(null);
  const [viewing, setViewing] = useState(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("school_licences")
      .select("*, owner:profiles!school_licences_owner_id_fkey(id, full_name, email), billing_plans(name), licence_seats(id, user_id, joined_at, profiles(full_name, email))")
      .order("created_at", { ascending: false });
    if (error) showToast(error.message, "error");
    setRows(data || []);
  }, [showToast]);

  useEffect(() => {
    load();
    supabase
      .from("profiles")
      .select("id, full_name, email, role")
      .in("role", ["teacher", "admin", "super_admin"])
      .order("full_name")
      .then(({ data }) => setStaff(data || []));
  }, [load]);

  async function removeSeat(l, s) {
    const { error } = await supabase.rpc("remove_licence_seat", { p_licence: l.id, p_user: s.user_id });
    if (error) return showToast(error.message, "error");
    showToast("Seat freed");
    await load();
    setViewing((v) => (v ? { ...v, licence_seats: v.licence_seats.filter((x) => x.id !== s.id) } : v));
  }

  const schoolPlan = catalog.plans.find((p) => p.kind === "school");

  return (
    <>
      <Panel
        title="School licences"
        action={
          <Button
            variant="primary"
            onClick={() =>
              setEditing({ name: "", owner_id: "", plan_id: schoolPlan?.id || "", seats: 10, starts_at: new Date().toISOString().slice(0, 10), ends_at: inAYear(), amount: "", currency: "BDT", note: "", status: "active" })
            }
          >
            New licence
          </Button>
        }
        bodyClassName=""
      >
        {rows === null ? (
          <div style={{ padding: 16 }}><Skeleton height={100} /></div>
        ) : rows.length === 0 ? (
          <EmptyState title="No school licences yet">
            Sell a school or team a number of seats. Its teacher shares a join code and sees who joined under School seats.
          </EmptyState>
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead><tr><th>School</th><th>Managed by</th><th>Seats</th><th>Join code</th><th>Dates</th><th className="adm-cell-right">Paid</th><th /></tr></thead>
              <tbody>
                {rows.map((l) => {
                  const active = l.status === "active" && new Date(l.ends_at) > new Date();
                  return (
                    <tr key={l.id}>
                      <td className="adm-cell-primary" data-label="School">
                        <span className="adm-person-name">{l.name}</span> {!active && <Badge tone="danger">Ended</Badge>}
                        <div className="adm-cell-muted">{l.billing_plans?.name}</div>
                      </td>
                      <td data-label="Managed by">{l.owner ? displayName(l.owner) : "—"}</td>
                      <td data-label="Seats" className="tv-num">
                        <button type="button" className="adm-link sub-linkbtn" onClick={() => setViewing(l)}>{l.licence_seats?.length || 0} of {l.seats}</button>
                      </td>
                      <td data-label="Join code" className="st-pay-mono">{l.join_code}</td>
                      <td data-label="Dates" className="adm-cell-muted">{fmtDate(l.starts_at)} → {fmtDate(l.ends_at)}</td>
                      <td className="adm-cell-right tv-num" data-label="Paid">{l.amount ? money(l.amount, l.currency) : "—"}</td>
                      <td className="adm-cell-right">
                        <Button variant="ghost" onClick={() => setEditing({ ...l, starts_at: l.starts_at.slice(0, 10), ends_at: l.ends_at.slice(0, 10), amount: l.amount ?? "", note: l.note || "", owner_id: l.owner_id || "" })}>Edit</Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      {schoolPlan && (
        <p className="adm-help" style={{ marginTop: 8 }}>
          List price: {money(planPrice(schoolPlan, "BDT", "year"), "BDT")} per seat a year
          {planPrice(schoolPlan, "USD", "year") !== null ? ` (${money(planPrice(schoolPlan, "USD", "year"), "USD")})` : ""}. Record what the school actually paid on the licence.
        </p>
      )}

      {editing && (
        <LicenceDialog
          licence={editing}
          catalog={catalog}
          staff={staff}
          onClose={() => setEditing(null)}
          onSaved={(m) => {
            setEditing(null);
            showToast(m);
            load();
          }}
          showToast={showToast}
        />
      )}
      {viewing && (
        <Dialog title={`Seats at ${viewing.name}`} onClose={() => setViewing(null)} width={560}>
          {viewing.licence_seats?.length ? (
            <ul className="sub-list">
              {viewing.licence_seats.map((s) => (
                <li key={s.id}>
                  <span>{displayName(s.profiles)} <span className="adm-cell-muted">{s.profiles?.email}</span></span>
                  <Button variant="ghost" onClick={() => removeSeat(viewing, s)}>Free seat</Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="adm-help">Nobody has joined yet. Code: <strong className="st-pay-mono">{viewing.join_code}</strong></p>
          )}
        </Dialog>
      )}
    </>
  );
}

function LicenceDialog({ licence, catalog, staff, onClose, onSaved, showToast }) {
  const isNew = !licence.id;
  const [l, setL] = useState(licence);
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setL((x) => ({ ...x, [k]: v }));
  const plan = catalog.plans.find((p) => p.id === l.plan_id);
  const suggested = plan ? planPrice(plan, l.currency, "year") : null;

  async function save(e) {
    e.preventDefault();
    if (!l.name.trim()) return showToast("Name the school", "error");
    if (!(Number(l.seats) > 0)) return showToast("Seats must be at least 1", "error");
    if (new Date(l.ends_at) <= new Date(l.starts_at)) return showToast("The end date must be after the start", "error");
    setBusy(true);
    const { data: auth } = await supabase.auth.getUser();
    const row = {
      name: l.name.trim(),
      owner_id: l.owner_id || null,
      plan_id: l.plan_id,
      seats: Number(l.seats),
      starts_at: new Date(l.starts_at).toISOString(),
      ends_at: new Date(`${l.ends_at}T23:59:59`).toISOString(),
      amount: l.amount === "" ? null : Number(l.amount),
      currency: l.currency,
      note: l.note.trim() || null,
      status: l.status,
      ...(isNew ? { created_by: auth.user.id } : {}),
    };
    const { error } = isNew ? await supabase.from("school_licences").insert(row) : await supabase.from("school_licences").update(row).eq("id", licence.id);
    if (!error && row.amount && isNew) {
      // Count the school's payment in revenue.
      await supabase.from("payments").insert({
        user_id: row.owner_id || auth.user.id,
        plan_name: `School: ${row.name}`,
        amount: row.amount,
        currency: row.currency,
        payment_method: "School invoice",
        status: "completed",
        paid_at: new Date().toISOString(),
      });
    }
    setBusy(false);
    if (error) return showToast(error.message, "error");
    onSaved(isNew ? `${row.name} created. Share the join code with its teacher.` : `${row.name} saved`);
  }

  return (
    <Dialog
      title={isNew ? "New school licence" : `Edit ${licence.name}`}
      onClose={onClose}
      width={600}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <button type="submit" form="lic-form" className="adm-btn adm-btn-primary" disabled={busy}>{busy ? "Saving…" : "Save licence"}</button>
        </>
      }
    >
      <form id="lic-form" className="sub-form" onSubmit={save}>
        <Field label="School or team name">{(id) => <input id={id} className="adm-input" value={l.name} onChange={(e) => set("name", e.target.value)} required />}</Field>
        <div className="sub-form-row">
          <Field label="Managed by" help="Sees the join code and seat holders under School seats.">
            {(id) => (
              <select id={id} className="adm-select" value={l.owner_id} onChange={(e) => set("owner_id", e.target.value)}>
                <option value="">Nobody yet</option>
                {staff.map((s) => <option key={s.id} value={s.id}>{displayName(s)} ({s.role.replace("_", " ")})</option>)}
              </select>
            )}
          </Field>
          <Field label="Plan for each seat">
            {(id) => (
              <select id={id} className="adm-select" value={l.plan_id} onChange={(e) => set("plan_id", e.target.value)}>
                {catalog.plans.filter((p) => p.kind !== "free").map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            )}
          </Field>
        </div>
        <div className="sub-form-row sub-form-row-3">
          <Field label="Seats">{(id) => <input id={id} type="number" min="1" className="adm-input" value={l.seats} onChange={(e) => set("seats", e.target.value)} />}</Field>
          <Field label="From">{(id) => <input id={id} type="date" className="adm-input" value={l.starts_at} onChange={(e) => set("starts_at", e.target.value)} />}</Field>
          <Field label="Until">{(id) => <input id={id} type="date" className="adm-input" value={l.ends_at} onChange={(e) => set("ends_at", e.target.value)} />}</Field>
        </div>
        <div className="sub-form-row">
          <Field label="Amount the school paid" help={suggested ? `List price: ${money(suggested * Number(l.seats || 0), l.currency)} for ${l.seats} seats a year.` : "Recorded in revenue when you create the licence."}>
            {(id) => <input id={id} type="number" min="0" className="adm-input" value={l.amount} onChange={(e) => set("amount", e.target.value)} disabled={!isNew} />}
          </Field>
          <Field label="Currency">
            {(id) => (
              <select id={id} className="adm-select" value={l.currency} onChange={(e) => set("currency", e.target.value)} disabled={!isNew}>
                <option value="BDT">Taka</option>
                <option value="USD">US dollars</option>
              </select>
            )}
          </Field>
        </div>
        <Field label="Note">{(id) => <input id={id} className="adm-input" value={l.note} onChange={(e) => set("note", e.target.value)} placeholder="Invoice number, contact person" />}</Field>
        {!isNew && (
          <Field label="Status">
            {(id) => (
              <select id={id} className="adm-select" value={l.status} onChange={(e) => set("status", e.target.value)}>
                <option value="active">Active</option>
                <option value="ended">Ended (seats stop working)</option>
              </select>
            )}
          </Field>
        )}
      </form>
    </Dialog>
  );
}
