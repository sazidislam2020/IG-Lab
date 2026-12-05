import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../../lib/supabase";
import { fmtDate, daysLeft } from "../../lib/billing";
import { PageHeader, Panel, Button, Badge, EmptyState, Skeleton, Segment, SearchInput, Dialog, Field, useToast } from "../../components/admin/ui";
import { timeAgo, fullDate, displayName } from "../../components/admin/format";
import "../TeacherPages.css";
import "../StudentPages.css";

// School requests from the /schools form (and the teacher dashboard), and
// the free 30-day pilots started from them. start_school_pilot() creates a
// licence on the school plan with a join code; the admin sends the code to
// the school on WhatsApp.

const STATUSES = ["new", "contacted", "pilot", "won", "lost"];
const STATUS_LABEL = { new: "New", contacted: "Contacted", pilot: "Pilot", won: "Won", lost: "Lost" };
const STATUS_TONE = { new: "info", contacted: "warn", pilot: "violet", won: "success", lost: "neutral" };
const KIND_LABEL = { demo: "Demo", pilot: "Free pilot", quote: "Price quote", question: "Question" };
const ROLE_LABEL = { principal: "Principal", ict_teacher: "ICT teacher", teacher: "Teacher", club: "Club / coaching centre", other: "Other" };

/** Bangladesh numbers for wa.me: 017... -> 88017..., keeps other country codes. */
function waNumber(phone) {
  let d = String(phone || "").replace(/\D/g, "");
  if (!d) return "";
  if (d.startsWith("00")) d = d.slice(2);
  if (d.length === 11 && d.startsWith("01")) d = `88${d}`;
  else if (d.length === 10 && d.startsWith("1")) d = `880${d}`;
  return d;
}

export default function AdminSchools() {
  const [rows, setRows] = useState(null);
  const [pilots, setPilots] = useState(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("new");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(null);
  const [starting, setStarting] = useState(null);
  const [started, setStarted] = useState(null); // { request, result, seats }
  const [managing, setManaging] = useState(null);
  const [toast, showToast] = useToast();

  const load = useCallback(async () => {
    const [r, p] = await Promise.all([
      supabase
        .from("school_requests")
        .select("*, licence:school_licences(id, join_code, ends_at, seats)")
        .order("created_at", { ascending: false })
        .limit(500),
      supabase
        .from("school_licences")
        .select("id, name, seats, join_code, starts_at, ends_at, status, note, owner:profiles!school_licences_owner_id_fkey(full_name, email), licence_seats(count)")
        .like("note", "Pilot%")
        .order("ends_at", { ascending: true })
        .limit(200),
    ]);
    setError(r.error?.message || p.error?.message || "");
    setRows(r.data || []);
    setPilots(p.data || []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(() => {
    const c = { all: (rows || []).length };
    for (const s of STATUSES) c[s] = (rows || []).filter((r) => r.status === s).length;
    return c;
  }, [rows]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (rows || [])
      .filter((r) => tab === "all" || r.status === tab)
      .filter((r) => !q || [r.name, r.school, r.city, r.phone, r.email, r.message].join(" ").toLowerCase().includes(q));
  }, [rows, tab, query]);

  const activePilots = (pilots || []).filter((l) => l.status === "active" && new Date(l.ends_at) > new Date());

  return (
    <>
      <PageHeader
        title="Schools"
        description="Demo, pilot and price requests from schools, teachers and clubs. Reply within one working day; the form promises that."
      />

      {error && <div className="adm-notice adm-notice-danger" style={{ marginBottom: 14 }}>Couldn't load everything: {error}</div>}

      {!rows ? (
        <>
          <Skeleton height={36} width={360} style={{ marginBottom: 16 }} />
          {[0, 1, 2].map((i) => <Skeleton key={i} height={72} style={{ marginBottom: 10 }} />)}
        </>
      ) : (
        <>
          <div className="adm-toolbar">
            <Segment
              label="Status"
              value={tab}
              onChange={setTab}
              options={[...STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s], count: counts[s] })), { value: "all", label: "All", count: counts.all }]}
            />
            <SearchInput value={query} onChange={setQuery} placeholder="Name, school, phone or email" label="Search requests" />
          </div>

          {shown.length === 0 ? (
            <EmptyState title={query ? "No request matches" : tab === "new" ? "No new requests" : `Nothing marked ${STATUS_LABEL[tab] || "here"}`}>
              {!query && tab === "new" && "Requests from the For schools page show up here, and every admin gets an email."}
            </EmptyState>
          ) : (
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Who</th>
                    <th>School</th>
                    <th>Wants</th>
                    <th>Contact</th>
                    <th>Sent</th>
                    <th className="adm-cell-right"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r) => (
                    <tr key={r.id}>
                      <td className="adm-cell-primary">
                        <div className="adm-person-text">
                          <div className="adm-person-name">{r.name}</div>
                          <div className="adm-person-sub">{ROLE_LABEL[r.role] || r.role || "–"}{r.lang === "bn" ? " · Bangla" : ""}</div>
                        </div>
                      </td>
                      <td data-label="School">
                        <div>{r.school || <span className="adm-cell-muted">–</span>}</div>
                        <div className="adm-person-sub">
                          {[r.city, r.students ? `${r.students.toLocaleString()} students` : null].filter(Boolean).join(" · ")}
                        </div>
                      </td>
                      <td data-label="Wants" style={{ maxWidth: 320 }}>
                        <Badge tone={r.kind === "pilot" ? "violet" : "neutral"}>{KIND_LABEL[r.kind] || r.kind}</Badge>
                        {r.message && <div className="st-pay-note" style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{r.message}</div>}
                        {r.admin_note && <div className="adm-person-sub" style={{ marginTop: 4 }}>Note: {r.admin_note}</div>}
                      </td>
                      <td data-label="Contact">
                        <div style={{ display: "grid", gap: 2 }}>
                          {r.phone && (
                            <a className="adm-link" href={`https://wa.me/${waNumber(r.phone)}`} target="_blank" rel="noreferrer" title="Open WhatsApp">
                              {r.phone} (WhatsApp)
                            </a>
                          )}
                          {r.email && <a className="adm-link" href={`mailto:${r.email}`} style={{ overflowWrap: "anywhere" }}>{r.email}</a>}
                        </div>
                      </td>
                      <td data-label="Sent" title={fullDate(r.created_at)}>
                        {timeAgo(r.created_at)}
                        <div style={{ marginTop: 4 }}><Badge tone={STATUS_TONE[r.status]}>{STATUS_LABEL[r.status] || r.status}</Badge></div>
                      </td>
                      <td className="adm-cell-right">
                        <div className="st-pay-row-actions">
                          <Button variant="ghost" onClick={() => setEditing(r)}>Status / note</Button>
                          {r.licence ? (
                            <Button variant="ghost" onClick={() => setStarted({ request: r, result: { join_code: r.licence.join_code, ends_at: r.licence.ends_at, owner_found: true }, seats: r.licence.seats })}>
                              Pilot code
                            </Button>
                          ) : (
                            <Button variant="primary" onClick={() => setStarting(r)}>Start 30-day pilot</Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      <Panel title="Active pilots" className="tv-section" bodyClassName="tv-flush">
        {!pilots ? (
          <div style={{ padding: 16 }}><Skeleton height={48} /></div>
        ) : activePilots.length === 0 ? (
          <div className="tv-clear tv-quiet">No active pilots. Start one from a request above.</div>
        ) : (
          <table className="adm-table">
            <thead>
              <tr>
                <th>Licence</th>
                <th>Managed by</th>
                <th>Join code</th>
                <th>Seats used</th>
                <th>Days left</th>
                <th className="adm-cell-right"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {activePilots.map((l) => {
                const used = l.licence_seats?.[0]?.count || 0;
                const left = daysLeft(l.ends_at);
                return (
                  <tr key={l.id}>
                    <td className="adm-cell-primary">
                      <div className="adm-person-name">{l.name}</div>
                      <div className="adm-person-sub">{fmtDate(l.starts_at)} to {fmtDate(l.ends_at)}</div>
                    </td>
                    <td data-label="Managed by">
                      {l.owner ? (
                        <>
                          <div>{displayName(l.owner)}</div>
                          <div className="adm-person-sub">{l.owner.email}</div>
                        </>
                      ) : (
                        <Badge tone="warn">Nobody yet</Badge>
                      )}
                    </td>
                    <td data-label="Join code" className="st-pay-mono">{l.join_code}</td>
                    <td data-label="Seats used" className="tv-num">{used} of {l.seats}</td>
                    <td data-label="Days left">
                      <Badge tone={left <= 5 ? "warn" : "neutral"}>{left <= 0 ? "Ends today" : `${left} day${left === 1 ? "" : "s"}`}</Badge>
                    </td>
                    <td className="adm-cell-right">
                      <Button variant="ghost" onClick={() => setManaging(l)}>{l.owner ? "Change manager" : "Set manager"}</Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Panel>
      {pilots && pilots.length > activePilots.length && (
        <p className="adm-help">{pilots.length - activePilots.length} ended pilot{pilots.length - activePilots.length === 1 ? "" : "s"} not shown.</p>
      )}

      {editing && (
        <EditRequest
          row={editing}
          onClose={() => setEditing(null)}
          onDone={() => {
            setEditing(null);
            showToast("Saved");
            load();
          }}
        />
      )}
      {starting && (
        <StartPilot
          row={starting}
          onClose={() => setStarting(null)}
          onDone={(result, seats) => {
            setStarting(null);
            setStarted({ request: starting, result, seats });
            load();
          }}
        />
      )}
      {started && <PilotReady {...started} onClose={() => setStarted(null)} showToast={showToast} />}
      {managing && (
        <SetManager
          licence={managing}
          onClose={() => setManaging(null)}
          onDone={(msg) => {
            setManaging(null);
            showToast(msg);
            load();
          }}
        />
      )}
      {toast}
    </>
  );
}

function EditRequest({ row, onClose, onDone }) {
  const [status, setStatus] = useState(row.status);
  const [note, setNote] = useState(row.admin_note || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    setBusy(true);
    setError("");
    const { error: err } = await supabase
      .from("school_requests")
      .update({ status, admin_note: note.trim() || null })
      .eq("id", row.id);
    setBusy(false);
    if (err) return setError(err.message);
    onDone();
  }

  return (
    <Dialog
      title={`${row.name}${row.school ? `, ${row.school}` : ""}`}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={save} disabled={busy}>{busy ? "Saving…" : "Save"}</Button>
        </>
      }
    >
      <Field label="Status">
        {(id) => (
          <select id={id} className="adm-select" value={status} onChange={(e) => setStatus(e.target.value)}>
            {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </select>
        )}
      </Field>
      <Field label="Admin note" help="Only admins see this. For example: called on 5 Dec, demo on Sunday 11 am.">
        {(id) => <textarea id={id} className="adm-textarea" rows={4} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />}
      </Field>
      {error && <div className="adm-notice adm-notice-danger" style={{ marginTop: 12 }}>{error}</div>}
    </Dialog>
  );
}

function StartPilot({ row, onClose, onDone }) {
  const [seats, setSeats] = useState(String(Math.min(Math.max(row.students || 30, 1), 2000)));
  const [days, setDays] = useState("30");
  const [owner, setOwner] = useState(row.email || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function start() {
    const s = Number(seats);
    const d = Number(days);
    if (!Number.isInteger(s) || s < 1 || s > 2000) return setError("Seats must be a whole number from 1 to 2000.");
    if (!Number.isInteger(d) || d < 1 || d > 120) return setError("Days must be a whole number from 1 to 120.");
    setBusy(true);
    setError("");
    const { data, error: err } = await supabase.rpc("start_school_pilot", {
      p_request: row.id,
      p_seats: s,
      p_days: d,
      p_owner_email: owner.trim() || null,
    });
    setBusy(false);
    if (err) return setError(err.message);
    onDone(data, s);
  }

  return (
    <Dialog
      title="Start a free pilot"
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={start} disabled={busy}>{busy ? "Starting…" : "Start pilot"}</Button>
        </>
      }
    >
      <p className="st-pay-dialog-text">
        Creates a licence on the school plan for <strong>{row.school || row.name}</strong> with a join code, free until the end date. The request moves to Pilot.
      </p>
      <Field label="Seats" help={row.students ? `They said ${row.students} students. Up to 2000.` : "Up to 2000."}>
        {(id) => <input id={id} className="adm-input" inputMode="numeric" value={seats} onChange={(e) => setSeats(e.target.value.replace(/\D/g, ""))} />}
      </Field>
      <Field label="Days" help="30 is the standard pilot. Up to 120.">
        {(id) => <input id={id} className="adm-input" inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value.replace(/\D/g, ""))} />}
      </Field>
      <Field label="Manager's account email" help="The teacher who will see the code and students' progress. If they have no account yet, leave it and set the manager later.">
        {(id) => <input id={id} className="adm-input" type="email" value={owner} onChange={(e) => setOwner(e.target.value)} />}
      </Field>
      {error && <div className="adm-notice adm-notice-danger" style={{ marginTop: 12 }}>{error}</div>}
    </Dialog>
  );
}

function pilotMessage({ request, result, seats }) {
  const site = window.location.origin;
  const until = fmtDate(result.ends_at);
  const code = result.join_code;
  if (request.lang === "bn") {
    return [
      `আসসালামু আলাইকুম ${request.name},`,
      `${request.school || "আপনার স্কুলের"} জন্য Ignite Lab-এর ফ্রি পাইলট চালু হয়েছে।`,
      "",
      `জয়েন কোড: ${code}`,
      `সিট: ${seats}`,
      `চলবে: ${until} পর্যন্ত`,
      "",
      "শিক্ষার্থীদের জন্য ধাপগুলো:",
      `১. ${site}/signup খুলে একটি অ্যাকাউন্ট করুন।`,
      `২. My plan পেজে গিয়ে জয়েন কোড ${code} লিখুন।`,
      "৩. পাঠ শুরু করুন।",
      "",
      result.owner_found
        ? `শিক্ষক: ${site}/school পেজে কোড, শিক্ষার্থীদের তালিকা ও অগ্রগতি দেখতে পাবেন।`
        : `শিক্ষক: ${request.email || "আপনার ইমেইল"} দিয়ে ${site}/signup-এ একটি অ্যাকাউন্ট করুন, তাহলে আমরা লাইসেন্সটি আপনার সাথে যুক্ত করে দেব।`,
      "",
      "কোনো প্রশ্ন থাকলে এখানেই লিখুন।",
    ].join("\n");
  }
  return [
    `Hello ${request.name},`,
    `Your free Ignite Lab pilot${request.school ? ` for ${request.school}` : ""} is ready.`,
    "",
    `Join code: ${code}`,
    `Seats: ${seats}`,
    `Until: ${until}`,
    "",
    "Steps for students:",
    `1. Open ${site}/signup and make an account.`,
    `2. Go to My plan and enter the join code ${code}.`,
    "3. Start the lessons.",
    "",
    result.owner_found
      ? `Teacher: open ${site}/school to see the code, your students and their progress.`
      : `Teacher: please make an account at ${site}/signup${request.email ? ` with ${request.email}` : ""} so we can link the licence to you.`,
    "",
    "Any questions, just reply here.",
  ].join("\n");
}

function PilotReady({ request, result, seats, onClose, showToast }) {
  const msg = pilotMessage({ request, result, seats });
  const wa = request.phone ? `https://wa.me/${waNumber(request.phone)}?text=${encodeURIComponent(msg)}` : `https://wa.me/?text=${encodeURIComponent(msg)}`;

  async function copy(text, label) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label} copied`);
    } catch {
      showToast("Couldn't copy. Select the text instead.", "error");
    }
  }

  return (
    <Dialog
      title="Pilot ready"
      onClose={onClose}
      width={560}
      footer={
        <>
          <Button onClick={onClose}>Done</Button>
          <a className="adm-btn adm-btn-primary" href={wa} target="_blank" rel="noreferrer">Send on WhatsApp</a>
        </>
      }
    >
      <div className="st-pay-copy" style={{ marginBottom: 12 }}>
        <span className="st-pay-copy-label">Join code</span>
        <span className="st-pay-copy-value st-pay-mono">{result.join_code}</span>
        <Button variant="ghost" onClick={() => copy(result.join_code, "Join code")}>Copy</Button>
      </div>
      <p className="st-pay-dialog-text">
        {seats} seats until <strong>{fmtDate(result.ends_at)}</strong>.{" "}
        {result.owner_found ? "The manager sees it on their School seats page." : "No account has that email yet, so set the manager later from Active pilots."}
      </p>
      <Field label="Message for the school" help={request.phone ? `Opens WhatsApp to ${request.phone}.` : "No phone given: WhatsApp opens without a number, or copy it into an email."}>
        {(id) => <textarea id={id} className="adm-textarea" rows={10} readOnly value={msg} />}
      </Field>
      <div style={{ marginTop: 8, display: "flex", gap: 8, flexWrap: "wrap" }}>
        <Button variant="ghost" onClick={() => copy(msg, "Message")}>Copy message</Button>
        {request.email && (
          <a className="adm-btn adm-btn-ghost" href={`mailto:${request.email}?subject=${encodeURIComponent("Your Ignite Lab pilot")}&body=${encodeURIComponent(msg)}`}>
            Email it
          </a>
        )}
      </div>
    </Dialog>
  );
}

function SetManager({ licence, onClose, onDone }) {
  const [email, setEmail] = useState(licence.owner?.email || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    const e = email.trim().toLowerCase();
    if (!e) return setError("Write the manager's account email.");
    setBusy(true);
    setError("");
    const { data: people, error: findErr } = await supabase.from("profiles").select("id, full_name, email").eq("email", e).limit(1);
    if (findErr || !people?.length) {
      setBusy(false);
      return setError(findErr ? findErr.message : "No account has this email yet. Ask them to sign up first.");
    }
    const { error: err } = await supabase.from("school_licences").update({ owner_id: people[0].id }).eq("id", licence.id);
    setBusy(false);
    if (err) return setError(err.message);
    onDone(`${displayName(people[0])} now manages ${licence.name}`);
  }

  return (
    <Dialog
      title="Who manages this pilot?"
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={save} disabled={busy}>{busy ? "Saving…" : "Save"}</Button>
        </>
      }
    >
      <p className="st-pay-dialog-text">The manager sees the join code, the students and their progress on the School seats page.</p>
      <Field label="Account email">
        {(id) => <input id={id} className="adm-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />}
      </Field>
      {error && <div className="adm-notice adm-notice-danger" style={{ marginTop: 12 }}>{error}</div>}
    </Dialog>
  );
}
