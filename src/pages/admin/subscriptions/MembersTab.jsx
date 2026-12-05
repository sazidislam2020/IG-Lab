import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../../../lib/supabase";
import { money, fmtDate, SOURCE_LABELS } from "../../../lib/billing";
import { Panel, Button, Badge, Dialog, Field, Segment, SearchInput, EmptyState, Skeleton } from "../../../components/admin/ui";
import { displayName } from "../../../components/admin/format";

const FILTERS = [
  { value: "active", label: "Active" },
  { value: "paid", label: "Paying" },
  { value: "trial", label: "Trials" },
  { value: "grant", label: "Given by admin" },
  { value: "ended", label: "Ended" },
];

export default function MembersTab({ catalog, showToast }) {
  const [rows, setRows] = useState(null);
  const [filter, setFilter] = useState("active");
  const [q, setQ] = useState("");
  const [granting, setGranting] = useState(false);
  const [ending, setEnding] = useState(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("memberships")
      .select("*, member:profiles!memberships_user_id_fkey(id, full_name, email)")
      .order("created_at", { ascending: false })
      .limit(1000);
    if (error) showToast(error.message, "error");
    setRows(data || []);
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const list = useMemo(() => {
    if (!rows) return [];
    const now = Date.now();
    const isLive = (m) => m.status === "active" && (!m.ends_at || new Date(m.ends_at).getTime() > now);
    const needle = q.trim().toLowerCase();
    return rows
      .filter((m) =>
        filter === "active" ? isLive(m)
          : filter === "paid" ? isLive(m) && ["payment", "legacy", "coupon"].includes(m.source)
            : filter === "trial" ? isLive(m) && m.source === "trial"
              : filter === "grant" ? isLive(m) && m.source === "grant"
                : !isLive(m))
      .filter((m) => !needle || `${m.member?.full_name || ""} ${m.member?.email || ""} ${m.name}`.toLowerCase().includes(needle));
  }, [rows, filter, q]);

  return (
    <>
      <Panel
        title="Subscribers"
        action={<Button variant="primary" onClick={() => setGranting(true)}>Give access</Button>}
        bodyClassName=""
      >
        <div className="sub-toolbar">
          <Segment options={FILTERS} value={filter} onChange={setFilter} label="Show" />
          <SearchInput value={q} onChange={setQ} placeholder="Name, email or plan" />
        </div>
        {rows === null ? (
          <div style={{ padding: 16 }}><Skeleton height={120} /></div>
        ) : list.length === 0 ? (
          <EmptyState title="Nobody here">Try another filter, or give someone access by hand.</EmptyState>
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr><th>Member</th><th>Plan</th><th>How</th><th className="adm-cell-right">Paid</th><th>Dates</th><th /></tr>
              </thead>
              <tbody>
                {list.map((m) => {
                  const live = m.status === "active" && (!m.ends_at || new Date(m.ends_at) > new Date());
                  const future = new Date(m.starts_at) > new Date();
                  return (
                    <tr key={m.id}>
                      <td className="adm-cell-primary" data-label="Member">
                        <span className="adm-person-name">{displayName(m.member)}</span>
                        <div className="adm-cell-muted">{m.member?.email}</div>
                      </td>
                      <td data-label="Plan">
                        {m.name}
                        {m.billing_interval !== "none" && <div className="adm-cell-muted">{m.billing_interval === "year" ? "Yearly" : "Monthly"}</div>}
                      </td>
                      <td data-label="How">
                        <Badge tone={m.source === "trial" ? "info" : m.source === "grant" ? "violet" : "success"}>{SOURCE_LABELS[m.source]}</Badge>
                        {m.cancel_at_period_end && live && <div className="adm-cell-muted">Won't renew</div>}
                      </td>
                      <td className="adm-cell-right tv-num" data-label="Paid">{m.amount !== null ? money(m.amount, m.currency || "BDT") : "—"}</td>
                      <td data-label="Dates">
                        {future ? `Starts ${fmtDate(m.starts_at)}` : fmtDate(m.starts_at)} → {m.ends_at ? fmtDate(m.ends_at) : "no end"}
                        {m.note && <div className="adm-cell-muted sub-note">{m.note}</div>}
                      </td>
                      <td className="adm-cell-right">
                        {m.status === "active" && <Button variant="ghost" onClick={() => setEnding(m)}>End access</Button>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {granting && (
        <GrantDialog
          catalog={catalog}
          onClose={() => setGranting(false)}
          onDone={(msg) => {
            setGranting(false);
            showToast(msg);
            load();
          }}
          showToast={showToast}
        />
      )}
      {ending && (
        <EndDialog
          m={ending}
          onClose={() => setEnding(null)}
          onDone={() => {
            showToast(`${displayName(ending.member)} no longer has ${ending.name}`);
            setEnding(null);
            load();
          }}
          showToast={showToast}
        />
      )}
    </>
  );
}

function GrantDialog({ catalog, onClose, onDone, showToast }) {
  const [q, setQ] = useState("");
  const [people, setPeople] = useState([]);
  const [who, setWho] = useState(null);
  const [mode, setMode] = useState("plan");
  const [planId, setPlanId] = useState(catalog.plans.find((p) => p.slug === "all-access")?.id || catalog.plans.find((p) => p.kind !== "free")?.id || "");
  const [feats, setFeats] = useState([]);
  const [days, setDays] = useState("30");
  const [forever, setForever] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setPeople([]);
      return;
    }
    const t = setTimeout(async () => {
      const safe = term.replace(/[%,()]/g, "");
      const { data } = await supabase
        .from("profiles")
        .select("id, full_name, email, role")
        .or(`email.ilike.%${safe}%,full_name.ilike.%${safe}%`)
        .limit(8);
      setPeople(data || []);
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  async function grant(e) {
    e.preventDefault();
    if (!who) return showToast("Pick a member", "error");
    if (!note.trim()) return showToast("Say why (kept in the audit log)", "error");
    setBusy(true);
    const { error } = await supabase.rpc("admin_grant_access", {
      p_user: who.id,
      p_plan: mode === "plan" ? planId : null,
      p_features: mode === "features" ? feats : null,
      p_days: forever ? null : Number(days),
      p_note: note.trim(),
    });
    setBusy(false);
    if (error) return showToast(error.message, "error");
    onDone(`Access given to ${displayName(who)}`);
  }

  return (
    <Dialog
      title="Give access"
      onClose={onClose}
      width={560}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <button type="submit" form="grant-form" className="adm-btn adm-btn-primary" disabled={busy || !who}>{busy ? "Giving…" : "Give access"}</button>
        </>
      }
    >
      <form id="grant-form" className="sub-form" onSubmit={grant}>
        <p className="adm-help">For scholarships, partners, prizes or fixing a payment. No payment is recorded.</p>
        {who ? (
          <div className="sub-picked">
            <span><strong>{displayName(who)}</strong> {who.email}</span>
            <Button variant="ghost" onClick={() => setWho(null)}>Change</Button>
          </div>
        ) : (
          <Field label="Member">
            {(id) => (
              <>
                <input id={id} className="adm-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type a name or email" autoComplete="off" />
                {people.length > 0 && (
                  <ul className="sub-people">
                    {people.map((p) => (
                      <li key={p.id}>
                        <button type="button" onClick={() => setWho(p)}>
                          <strong>{displayName(p)}</strong> <span className="adm-cell-muted">{p.email}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </Field>
        )}

        <Segment options={[{ value: "plan", label: "A plan" }, { value: "features", label: "Chosen features" }]} value={mode} onChange={setMode} label="Give" />
        {mode === "plan" ? (
          <Field label="Plan">
            {(id) => (
              <select id={id} className="adm-select" value={planId} onChange={(e) => setPlanId(e.target.value)}>
                {catalog.plans.filter((p) => p.kind !== "free").map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            )}
          </Field>
        ) : (
          <div className="sub-checks">
            {catalog.features.filter((f) => f.key !== "data_reader").map((f) => (
              <label key={f.key} className="sub-check">
                <input type="checkbox" checked={feats.includes(f.key)} onChange={() => setFeats((x) => (x.includes(f.key) ? x.filter((k) => k !== f.key) : [...x, f.key]))} />
                <span>{f.name}</span>
              </label>
            ))}
          </div>
        )}
        <div className="sub-form-row">
          <Field label="For how many days">
            {(id) => <input id={id} type="number" min="1" max="3650" className="adm-input" value={days} onChange={(e) => setDays(e.target.value)} disabled={forever} />}
          </Field>
          <label className="sub-check sub-check-inline">
            <input type="checkbox" checked={forever} onChange={(e) => setForever(e.target.checked)} />
            <span>No end date</span>
          </label>
        </div>
        <Field label="Why" help="Kept in the audit log and shown to the member.">
          {(id) => <input id={id} className="adm-input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Scholarship, spring 2027" required />}
        </Field>
      </form>
    </Dialog>
  );
}

function EndDialog({ m, onClose, onDone, showToast }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  async function end() {
    if (!note.trim()) return showToast("Say why (kept in the audit log)", "error");
    setBusy(true);
    const { error } = await supabase.rpc("admin_end_membership", { p_membership: m.id, p_note: note.trim() });
    setBusy(false);
    if (error) return showToast(error.message, "error");
    onDone();
  }
  return (
    <Dialog
      title={`End ${m.name} for ${displayName(m.member)}?`}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Keep it</Button>
          <Button variant="danger" onClick={end} disabled={busy}>End access now</Button>
        </>
      }
    >
      <p>They lose what this gives them right away. {["payment", "legacy"].includes(m.source) && "No money is refunded automatically; refund them yourself if needed."}</p>
      <Field label="Why">{(id) => <input id={id} className="adm-input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Refunded on request" />}</Field>
    </Dialog>
  );
}
