import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../../lib/supabase";
import { PageHeader, Panel, Button, Badge, EmptyState, Skeleton, Segment, SearchInput, Dialog, Field, Switch, useToast } from "../../components/admin/ui";
import Icon from "../../components/Icon";
import "../StudentPages.css";
import "./subscriptions/subs.css";

// Referral partners (teachers, clubs, coaching centres...). Each has a code;
// visitors who arrive on {origin}/?ref=CODE are remembered for 60 days and
// the code is saved on their profile when they sign up. partner_stats()
// returns each partner row with sign-ups, trials, paying members, revenue
// and the uses of the partner's coupon.

const KINDS = [
  ["teacher", "Teacher"],
  ["club", "Club"],
  ["school", "School"],
  ["coaching", "Coaching centre"],
  ["influencer", "Influencer"],
  ["other", "Other"],
];
const kindLabel = (k) => KINDS.find(([v]) => v === k)?.[1] || k;
const taka = (v) => `৳${Math.round(Number(v) || 0).toLocaleString("en-US")}`;
const num = (v) => Number(v || 0).toLocaleString("en-US");

const blank = { code: "", name: "", kind: "teacher", email: "", phone: "", coupon_code: "", commission: "", note: "", is_active: true };

const partnerLink = (code) => `${window.location.origin}/?ref=${encodeURIComponent(code)}`;

export default function AdminPartners() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("active");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(null);
  const [toast, showToast] = useToast();

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.rpc("partner_stats");
    setError(err ? err.message : "");
    setRows(Array.isArray(data) ? data : []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const groups = useMemo(() => {
    const all = rows || [];
    return { active: all.filter((r) => r.is_active), off: all.filter((r) => !r.is_active) };
  }, [rows]);

  const shown = useMemo(() => {
    const list = groups[tab] || [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((r) => [r.code, r.name, r.phone, r.coupon_code, r.note].join(" ").toLowerCase().includes(q));
  }, [groups, tab, query]);

  const totals = useMemo(() => {
    const a = groups.active;
    return {
      signups: a.reduce((s, r) => s + Number(r.signups || 0), 0),
      signups30: a.reduce((s, r) => s + Number(r.signups_30d || 0), 0),
      paying: a.reduce((s, r) => s + Number(r.paying || 0), 0),
      revenue: a.reduce((s, r) => s + Number(r.revenue_bdt || 0), 0),
    };
  }, [groups]);

  async function copy(text, what) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${what} copied`);
    } catch {
      showToast("Couldn't copy. Select the text and copy it by hand.", "error");
    }
  }

  async function setActive(r, on) {
    const { error: err } = await supabase.from("partners").update({ is_active: on }).eq("id", r.id);
    if (err) return showToast(err.message, "error");
    showToast(on ? `${r.name} is active again` : `${r.name} switched off. Their link still counts visits, but they're hidden from the active list.`);
    load();
  }

  return (
    <>
      <PageHeader
        title="Partners"
        description="Teachers, clubs and others who send students to us. Each one gets a link with their code; sign-ups from it are counted here."
        actions={<Button variant="primary" onClick={() => setEditing({ ...blank })}>New partner</Button>}
      />

      {error && (
        <div className="adm-notice adm-notice-danger" style={{ marginBottom: 14 }}>
          Couldn't load partners: {error}. If it says the function doesn't exist, run <code>supabase/migrations/0030_icp_growth.sql</code>.
        </div>
      )}

      {!rows ? (
        <>
          <Skeleton height={80} style={{ marginBottom: 16 }} />
          {[0, 1, 2].map((i) => <Skeleton key={i} height={64} style={{ marginBottom: 10 }} />)}
        </>
      ) : (
        <div className="sub-stack">
          <div className="sub-kpis">
            <div className="sub-kpi"><div className="sub-kpi-label">Active partners</div><div className="sub-kpi-value">{num(groups.active.length)}</div></div>
            <div className="sub-kpi">
              <div className="sub-kpi-label">Sign-ups from partners</div>
              <div className="sub-kpi-value">{num(totals.signups)}</div>
              <div className="sub-kpi-hint">{num(totals.signups30)} in the last 30 days</div>
            </div>
            <div className="sub-kpi"><div className="sub-kpi-label">Paying now</div><div className="sub-kpi-value">{num(totals.paying)}</div></div>
            <div className="sub-kpi">
              <div className="sub-kpi-label">Revenue from partners</div>
              <div className="sub-kpi-value">{taka(totals.revenue)}</div>
              <div className="sub-kpi-hint">Confirmed taka payments, all time</div>
            </div>
          </div>

          <Panel title="Partner list" bodyClassName="">
            <div className="sub-toolbar">
              <Segment
                label="Show"
                value={tab}
                onChange={setTab}
                options={[
                  { value: "active", label: "Active", count: groups.active.length },
                  { value: "off", label: "Switched off", count: groups.off.length },
                ]}
              />
              <SearchInput value={query} onChange={setQuery} placeholder="Code, name or phone" label="Search partners" />
            </div>
            {shown.length === 0 ? (
              <EmptyState
                title={query ? "No partner matches" : tab === "active" ? "No partners yet" : "No switched-off partners"}
                action={!query && tab === "active" ? <Button variant="primary" onClick={() => setEditing({ ...blank })}>Add the first partner</Button> : null}
              >
                {!query && tab === "active" && "Add a teacher or club, then send them their link. Everyone who signs up from it is counted here."}
              </EmptyState>
            ) : (
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead>
                    <tr>
                      <th>Partner</th>
                      <th>Link</th>
                      <th className="adm-cell-right">Sign-ups</th>
                      <th className="adm-cell-right">Trials</th>
                      <th className="adm-cell-right">Paying</th>
                      <th className="adm-cell-right">Revenue</th>
                      <th className="adm-cell-right">Coupon uses</th>
                      <th>On</th>
                      <th className="adm-cell-right"><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((r) => {
                      const link = partnerLink(r.code);
                      const wa = `https://wa.me/${(r.phone || "").replace(/\D/g, "")}?text=${encodeURIComponent(
                        `Your Ignite Lab partner link: ${link}${r.coupon_code ? `\nCoupon for your students: ${r.coupon_code}` : ""}`,
                      )}`;
                      return (
                        <tr key={r.id}>
                          <td className="adm-cell-primary">
                            <div className="adm-person-text">
                              <div className="adm-person-name">
                                {r.name} <Badge tone="neutral">{kindLabel(r.kind)}</Badge>
                              </div>
                              <div className="adm-person-sub">
                                <span className="st-pay-mono">{r.code}</span>
                                {r.phone && <> · {r.phone}</>}
                                {r.user_id && <> · has an account</>}
                              </div>
                              {r.commission && <div className="adm-cell-muted sub-note">Agreed: {r.commission}</div>}
                            </div>
                          </td>
                          <td data-label="Link">
                            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                              <Button variant="ghost" onClick={() => copy(link, "Link")} aria-label={`Copy link for ${r.name}`} title={link}>
                                <Icon name="copy" size={14} /> Copy link
                              </Button>
                              <a
                                className="adm-btn adm-btn-ghost"
                                href={r.phone ? wa : `https://wa.me/?text=${encodeURIComponent(`Your Ignite Lab partner link: ${link}`)}`}
                                target="_blank"
                                rel="noreferrer"
                                aria-label={`Share ${r.name}'s link on WhatsApp`}
                              >
                                WhatsApp
                              </a>
                            </div>
                            {r.coupon_code && (
                              <div className="adm-cell-muted">
                                Coupon <span className="st-pay-mono">{r.coupon_code}</span>
                              </div>
                            )}
                          </td>
                          <td data-label="Sign-ups" className="adm-cell-right tv-num">
                            {num(r.signups)}
                            {Number(r.signups_30d) > 0 && <div className="adm-cell-muted">{num(r.signups_30d)} in 30 days</div>}
                          </td>
                          <td data-label="Trials" className="adm-cell-right tv-num">{num(r.trials)}</td>
                          <td data-label="Paying" className="adm-cell-right tv-num">
                            {num(r.paying)}
                            {Number(r.paid_ever) > 0 && <div className="adm-cell-muted">{num(r.paid_ever)} ever</div>}
                          </td>
                          <td data-label="Revenue" className="adm-cell-right tv-num">{taka(r.revenue_bdt)}</td>
                          <td data-label="Coupon uses" className="adm-cell-right tv-num">{r.coupon_code ? num(r.coupon_uses) : "—"}</td>
                          <td data-label="On">
                            <Switch checked={r.is_active} onChange={(v) => setActive(r, v)} label={`${r.name} active`} hideLabel />
                          </td>
                          <td className="adm-cell-right">
                            <Button variant="ghost" onClick={() => setEditing(r)}>Edit</Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>

          <p className="adm-help">
            Revenue counts confirmed taka payments by people who signed up with the partner's code. Coupon uses count every redemption of the
            partner's coupon, whoever used it. Make coupons in <Link className="adm-link" to="/admin/subscriptions?tab=coupons">Subscriptions → Coupons</Link>.
          </p>
        </div>
      )}

      {editing && (
        <PartnerDialog
          partner={editing}
          onClose={() => setEditing(null)}
          onSaved={(msg) => {
            setEditing(null);
            showToast(msg);
            load();
          }}
          showToast={showToast}
        />
      )}
      {toast}
    </>
  );
}

function PartnerDialog({ partner, onClose, onSaved, showToast }) {
  const isNew = !partner.id;
  const [p, setP] = useState(() => ({
    ...blank,
    ...partner,
    email: "",
    phone: partner.phone || "",
    coupon_code: partner.coupon_code || "",
    commission: partner.commission || "",
    note: partner.note || "",
  }));
  const [accountEmail, setAccountEmail] = useState(null); // email of the linked account, when editing
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setP((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    if (!partner.user_id) return;
    supabase
      .from("profiles")
      .select("email")
      .eq("id", partner.user_id)
      .maybeSingle()
      .then(({ data }) => {
        setAccountEmail(data?.email || "");
        setP((x) => ({ ...x, email: x.email || data?.email || "" }));
      });
  }, [partner.user_id]);

  async function save(e) {
    e.preventDefault();
    const code = p.code.trim().toUpperCase().replace(/\s+/g, "");
    if (!/^[A-Z0-9_-]{3,24}$/.test(code)) return showToast("Code: 3 to 24 capital letters, digits, - or _", "error");
    if (!p.name.trim()) return showToast("Give the partner a name", "error");
    const phone = p.phone.trim();
    if (phone && !/^\+?[0-9 ()-]{6,20}$/.test(phone)) return showToast("Phone: digits only, like 01712345678 or +8801712345678", "error");
    const coupon = p.coupon_code.trim().toUpperCase();
    setBusy(true);

    // Their own account (optional), so they can see their numbers.
    let userId = null;
    const email = p.email.trim().toLowerCase();
    if (email) {
      const { data, error } = await supabase.from("profiles").select("id").eq("email", email).limit(1).maybeSingle();
      if (error) {
        setBusy(false);
        return showToast(error.message, "error");
      }
      if (!data) {
        setBusy(false);
        return showToast(`No account uses ${email}. Ask them to sign up first, or leave the email empty.`, "error");
      }
      userId = data.id;
    }

    let warn = "";
    if (coupon) {
      const { data: c } = await supabase.from("coupons").select("id").eq("code", coupon).maybeSingle();
      if (!c) warn = ` There's no coupon ${coupon} yet: create it in Subscriptions → Coupons.`;
    }

    const row = {
      code,
      name: p.name.trim(),
      kind: p.kind,
      user_id: userId,
      phone: phone || null,
      coupon_code: coupon || null,
      commission: p.commission.trim() || null,
      note: p.note.trim() || null,
      is_active: p.is_active,
    };
    const { error } = isNew ? await supabase.from("partners").insert(row) : await supabase.from("partners").update(row).eq("id", partner.id);
    setBusy(false);
    if (error) {
      const dup = /duplicate|unique/i.test(error.message);
      return showToast(dup ? `The code ${code} is already used by another partner` : error.message, "error");
    }
    onSaved((isNew ? `Partner ${code} added. Copy their link from the list.` : `${row.name} saved.`) + warn);
  }

  const codePreview = p.code.trim().toUpperCase() || "CODE";

  return (
    <Dialog
      title={isNew ? "New partner" : `Edit ${partner.name}`}
      onClose={onClose}
      width={620}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <button type="submit" form="partner-form" className="adm-btn adm-btn-primary" disabled={busy}>
            {busy ? "Saving…" : isNew ? "Add partner" : "Save partner"}
          </button>
        </>
      }
    >
      <form id="partner-form" className="sub-form" onSubmit={save}>
        <div className="sub-form-row">
          <Field label="Code" help={`Their link: ${window.location.origin}/?ref=${codePreview}`}>
            {(id) => (
              <input
                id={id}
                className="adm-input st-pay-mono"
                value={p.code}
                onChange={(e) => set("code", e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""))}
                placeholder="RAHIM-SIR"
                maxLength={24}
                required
                spellCheck={false}
              />
            )}
          </Field>
          <Field label="Name">
            {(id) => <input id={id} className="adm-input" value={p.name} onChange={(e) => set("name", e.target.value)} placeholder="Rahim Sir, Mirpur" required />}
          </Field>
        </div>
        <div className="sub-form-row">
          <Field label="Kind">
            {(id) => (
              <select id={id} className="adm-select" value={p.kind} onChange={(e) => set("kind", e.target.value)}>
                {KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            )}
          </Field>
          <Field label="Phone (WhatsApp)" help="Optional. Used for the WhatsApp share button.">
            {(id) => <input id={id} className="adm-input" type="tel" inputMode="tel" value={p.phone} onChange={(e) => set("phone", e.target.value)} placeholder="8801712345678" />}
          </Field>
        </div>
        <Field
          label="Their account email (optional)"
          help={
            accountEmail === ""
              ? "The linked account couldn't be found any more."
              : "If they have an Ignite Lab account, they can see their own numbers. They must sign up first."
          }
        >
          {(id) => <input id={id} className="adm-input" type="email" value={p.email} onChange={(e) => set("email", e.target.value)} placeholder="partner@example.com" autoComplete="off" />}
        </Field>
        <div className="sub-form-row">
          <Field label="Coupon code (optional)" help="A coupon they give out. Create it in Subscriptions → Coupons.">
            {(id) => <input id={id} className="adm-input st-pay-mono" value={p.coupon_code} onChange={(e) => set("coupon_code", e.target.value.toUpperCase())} placeholder="RAHIM10" spellCheck={false} />}
          </Field>
          <Field label="What we agreed" help="In words, for example 15% of the first payment.">
            {(id) => <input id={id} className="adm-input" value={p.commission} onChange={(e) => set("commission", e.target.value)} placeholder="15% of the first payment" />}
          </Field>
        </div>
        <Field label="Note for admins">
          {(id) => <textarea id={id} className="adm-textarea" rows={2} value={p.note} onChange={(e) => set("note", e.target.value)} />}
        </Field>
        <Switch checked={p.is_active} onChange={(v) => set("is_active", v)} label="Partner is active" />
        <p className="adm-help" style={{ margin: 0 }}>
          <Link className="adm-link" to="/admin/subscriptions?tab=coupons">Open Subscriptions → Coupons</Link> to make or change a coupon.
        </p>
      </form>
    </Dialog>
  );
}
