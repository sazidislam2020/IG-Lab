import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { supabase } from "../lib/supabase";
import { PageHeader, Button, Badge, EmptyState, Skeleton, Segment, Dialog, useToast } from "../components/admin/ui";
import Icon from "../components/Icon";
import "./TeacherPages.css";
import "./StudentPages.css";

const REFRESH_MS = 30000;

/** live | upcoming | ended, from the host's status first and then the clock. */
function phase(cls, now) {
  if (cls.status === "ended") return "ended";
  if (cls.status === "live") return "live";
  const start = new Date(cls.scheduled_at).getTime();
  const end = start + (cls.duration_min || 60) * 60000;
  if (now >= start && now <= end) return "live";
  return now < start ? "upcoming" : "ended";
}

function dayLabel(date, now) {
  const d = new Date(date);
  const today = new Date(now);
  const start = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((start(d) - start(today)) / 86400000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  return d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
}

function startsIn(date, now) {
  const mins = Math.round((new Date(date).getTime() - now) / 60000);
  if (mins < 1) return "starting now";
  if (mins < 60) return `in ${mins} min`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `in ${hrs} h ${mins % 60} min`;
  return null;
}

// Older classes stored the host's email as their name; show only the part
// before the @ so students never see a teacher's address.
const hostLabel = (name) => (name ? name.split("@")[0] : "");

const clock = (d) => new Date(d).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

export default function LiveClassesPage() {
  const { profile, isTeacher, isAdmin } = useAuth();
  const canHost = isTeacher || isAdmin;
  const [params, setParams] = useSearchParams();
  const moduleId = params.get("module");

  const [classes, setClasses] = useState(null);
  const [error, setError] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [view, setView] = useState("upcoming");
  const [moduleTitle, setModuleTitle] = useState("");
  const [ending, setEnding] = useState(null);
  const [busy, setBusy] = useState(false);
  const [toast, showToast] = useToast();

  const load = useCallback(async () => {
    const { data, error: err } = await supabase
      .from("live_classes")
      .select("id, title, description, subject, scheduled_at, duration_min, status, host_id, host_name, module_id")
      .order("scheduled_at");
    if (err) setError(err.message);
    else setError("");
    setClasses(data || []);
    setNow(Date.now());
  }, []);

  // Refresh quietly so a class that goes live shows up without a reload.
  useEffect(() => {
    load();
    const id = setInterval(load, REFRESH_MS);
    return () => clearInterval(id);
  }, [load]);

  useEffect(() => {
    if (!moduleId) return setModuleTitle("");
    supabase.from("course_modules").select("title").eq("id", moduleId).maybeSingle()
      .then(({ data }) => setModuleTitle(data?.title || "this module"));
  }, [moduleId]);

  const groups = useMemo(() => {
    if (!classes) return null;
    const scoped = classes
      .filter((c) => !moduleId || c.module_id === moduleId)
      .map((c) => ({ ...c, phase: phase(c, now) }));
    const live = scoped.filter((c) => c.phase === "live");
    const upcoming = scoped.filter((c) => c.phase === "upcoming");
    const past = scoped.filter((c) => c.phase === "ended").reverse();
    const hosting = scoped.filter((c) => c.host_id === profile?.id && c.phase !== "ended");
    return { live, upcoming, past, hosting };
  }, [classes, moduleId, now, profile?.id]);

  async function endClass() {
    setBusy(true);
    const { data, error: err } = await supabase
      .from("live_classes")
      .update({ status: "ended" })
      .eq("id", ending.id)
      .select("id");
    setBusy(false);
    if (err || !data?.length) {
      showToast(`Couldn't end the class${err ? `: ${err.message}` : ""}`, "error");
      return;
    }
    showToast(`Ended "${ending.title}"`);
    setEnding(null);
    load();
  }

  const list = !groups ? [] : view === "past" ? groups.past : view === "hosting" ? groups.hosting : groups.upcoming;
  const options = groups && [
    { value: "upcoming", label: "Upcoming", count: groups.upcoming.length },
    ...(canHost ? [{ value: "hosting", label: "You're hosting", count: groups.hosting.length }] : []),
    { value: "past", label: "Past", count: groups.past.length },
  ];

  // Group the list by day; the day is a real structure students plan around.
  const days = [];
  for (const c of list) {
    const label = dayLabel(c.scheduled_at, now);
    if (!days.length || days[days.length - 1].label !== label) days.push({ label, items: [] });
    days[days.length - 1].items.push(c);
  }

  return (
    <>
      <PageHeader
        title="Live classes"
        description={canHost ? "Schedule classes and run them by video call." : "Join your teachers by video call. Classes open here when they start."}
        actions={canHost && <Button variant="primary" to={moduleId ? `/classes/create?module=${moduleId}` : "/classes/create"}><Icon name="plus" size={15} /> Schedule a class</Button>}
      />

      {error && <div className="adm-notice adm-notice-danger" style={{ marginBottom: 14 }}>Couldn't load classes: {error}</div>}

      {moduleId && (
        <div className="tv-filter-chip">
          <span>Showing classes for <strong>{moduleTitle || "…"}</strong></span>
          <button type="button" className="adm-link tv-chip-clear" onClick={() => setParams({})}>Show all classes</button>
        </div>
      )}

      {!groups ? (
        <>
          <Skeleton height={90} style={{ marginBottom: 16 }} />
          {[0, 1, 2].map((i) => <Skeleton key={i} height={60} style={{ marginBottom: 10 }} />)}
        </>
      ) : (
        <>
          {groups.live.map((c) => {
            const mine = c.host_id === profile?.id;
            return (
              <section key={c.id} className="st-next st-live">
                <div className="st-next-text">
                  <div className="st-next-kicker"><span className="st-live-dot" aria-hidden="true" /> Live now{c.host_name ? ` with ${hostLabel(c.host_name)}` : ""}</div>
                  <div className="st-next-title">{c.title}</div>
                  <div className="st-next-sub">
                    Started {clock(c.scheduled_at)}, {c.duration_min} min{c.subject ? `. ${c.subject}` : ""}
                  </div>
                </div>
                <div className="st-live-actions">
                  {mine && <Button variant="ghost" className="st-danger-text" onClick={() => setEnding(c)}>End class</Button>}
                  <Button variant="primary" to={`/classes/${c.id}`}>{mine ? "Open room" : "Join class"}</Button>
                </div>
              </section>
            );
          })}

          <div className="adm-toolbar">
            <Segment label="Show" value={view} onChange={setView} options={options} />
          </div>

          {list.length === 0 ? (
            <EmptyState
              title={view === "past" ? "No past classes" : view === "hosting" ? "You aren't hosting any classes" : "No classes scheduled"}
              action={canHost && view !== "past" && <Button to={moduleId ? `/classes/create?module=${moduleId}` : "/classes/create"}>Schedule a class</Button>}
            >
              {view === "upcoming" && !canHost && (groups.live.length ? "The class above is the only one right now." : "Your teachers' classes appear here as soon as they're scheduled.")}
            </EmptyState>
          ) : (
            days.map((d) => (
              <section key={d.label} className="st-day">
                <h2 className="st-day-label">{d.label}</h2>
                <ul className="st-day-list">
                  {d.items.map((c) => <ClassRow key={c.id} c={c} now={now} mine={c.host_id === profile?.id} onEnd={() => setEnding(c)} />)}
                </ul>
              </section>
            ))
          )}
        </>
      )}

      {ending && (
        <Dialog
          title="End this class?"
          onClose={() => setEnding(null)}
          footer={
            <>
              <Button onClick={() => setEnding(null)}>Keep it</Button>
              <Button variant="danger" onClick={endClass} disabled={busy}>{busy ? "Ending…" : "End class"}</Button>
            </>
          }
        >
          <p>"{ending.title}" moves to Past and students can no longer join it.</p>
        </Dialog>
      )}
      {toast}
    </>
  );
}

function ClassRow({ c, now, mine, onEnd }) {
  const soon = c.phase === "upcoming" ? startsIn(c.scheduled_at, now) : null;
  return (
    <li className="st-class">
      <div className="st-class-time">
        <span className="st-class-clock">{clock(c.scheduled_at)}</span>
        <span className="st-class-dur">{c.duration_min} min</span>
      </div>
      <div className="st-grow st-class-main">
        <div className="st-class-title">{c.title}</div>
        <div className="st-module-sub">
          {c.host_name && <span>{mine ? "You're hosting" : `with ${hostLabel(c.host_name)}`}</span>}
          {c.subject && <span>{c.subject}</span>}
          {soon && <Badge tone="warn">Starts {soon}</Badge>}
          {c.phase === "ended" && <span>Ended</span>}
        </div>
        {c.description && <div className="st-class-desc">{c.description}</div>}
      </div>
      {c.phase !== "ended" && (
        <div className="st-class-actions">
          {mine && <Button variant="ghost" className="st-danger-text" onClick={onEnd}>End</Button>}
          {mine ? (
            <Button variant="primary" to={`/classes/${c.id}`}>Start</Button>
          ) : (
            <Link className="adm-btn" to={`/classes/${c.id}`}>Details</Link>
          )}
        </div>
      )}
    </li>
  );
}
