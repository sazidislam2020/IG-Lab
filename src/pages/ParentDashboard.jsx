// Parent view: add a child with the code from their Profile page, then see
// each child's week, totals, courses and plan. Data: my_children_progress().
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { supabase } from "../lib/supabase";
import { track } from "../lib/analytics";
import { useLang } from "../i18n/LanguageContext";
import { PageHeader, Panel, Button, Badge, EmptyState, Skeleton, useToast } from "../components/admin/ui";
import ContactButtons from "../components/ContactButtons";
import "./TeacherPages.css";
import "./StudentPages.css";

const TAP = { minHeight: 44 };
const WEEK = 7 * 24 * 3600 * 1000;

/** "2 days ago" in the current language. */
function agoText(date, t, n) {
  const mins = Math.floor((Date.now() - new Date(date).getTime()) / 60000);
  if (mins < 1) return t("app.ago_now");
  if (mins < 60) return t("app.ago_min", { n: n(mins) });
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return hrs === 1 ? t("app.ago_hour") : t("app.ago_hours", { n: n(hrs) });
  const days = Math.floor(hrs / 24);
  return days === 1 ? t("app.ago_yesterday") : t("app.ago_days", { n: n(days) });
}

function gradeLabel(g, t, n) {
  if (!g) return "";
  const m = /^class_(\d+)$/.exec(g);
  if (m) return t("app.grade_class", { n: n(m[1]) });
  if (g === "university" || g === "job_seeker" || g === "other") return t(`app.grade_${g}`);
  return g;
}

export default function ParentDashboard() {
  const { user, profile } = useAuth();
  const { t } = useLang();
  const [kids, setKids] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [code, setCode] = useState("");
  const [adding, setAdding] = useState(false);
  const [addMsg, setAddMsg] = useState(null); // { tone, text }
  const [toast, showToast] = useToast();

  const load = useCallback(async () => {
    setLoadError(false);
    const { data, error } = await supabase.rpc("my_children_progress");
    if (error) {
      setLoadError(true);
      setKids((k) => k || []);
      return;
    }
    setKids(Array.isArray(data) ? data : []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function addChild(e) {
    e.preventDefault();
    const clean = code.replace(/\s+/g, "").toUpperCase();
    if (clean.length !== 8) {
      setAddMsg({ tone: "danger", text: t("parent.code_short") });
      return;
    }
    setAdding(true);
    setAddMsg(null);
    const { data, error } = await supabase.rpc("link_child", { p_code: clean });
    setAdding(false);
    if (error) {
      setAddMsg({ tone: "danger", text: t("parent.add_failed", { error: error.message }) });
      return;
    }
    track("parent_linked");
    setCode("");
    setAddMsg({ tone: "success", text: t("parent.added", { name: data?.name || "" }) });
    load();
  }

  async function removeChild(child) {
    if (!window.confirm(t("parent.remove_confirm", { name: child.name }))) return;
    const { error } = await supabase
      .from("parent_links")
      .delete()
      .eq("parent_id", user.id)
      .eq("student_id", child.id);
    if (error) {
      showToast(t("parent.remove_failed", { error: error.message }), "error");
      return;
    }
    setKids((list) => (list || []).filter((k) => k.id !== child.id));
    showToast(t("parent.removed", { name: child.name }));
  }

  const email = profile?.email || user?.email || "";

  return (
    <>
      <PageHeader title={t("parent.title")} description={t("parent.intro")} />

      <div className="tv-stack" style={{ display: "grid", gap: 16 }}>
        <Panel title={t("parent.add_title")}>
          <form onSubmit={addChild} style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "flex-end" }}>
            <div style={{ flex: "1 1 200px", minWidth: 0 }}>
              <label className="adm-label" htmlFor="parent-code">{t("parent.code_label")}</label>
              <input
                id="parent-code"
                className="adm-input"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 12))}
                placeholder={t("parent.code_placeholder")}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                inputMode="text"
                style={{ ...TAP, fontSize: 18, letterSpacing: "0.12em", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}
              />
            </div>
            <Button variant="primary" type="submit" disabled={adding || !code.trim()} style={{ ...TAP, flex: "0 0 auto" }}>
              {adding ? t("parent.adding") : t("parent.add_btn")}
            </Button>
          </form>
          {addMsg && (
            <div className={`adm-notice adm-notice-${addMsg.tone}`} role={addMsg.tone === "danger" ? "alert" : "status"} style={{ marginTop: 12 }}>
              {addMsg.text}
            </div>
          )}
          <div style={{ marginTop: 16 }}>
            <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 6 }}>{t("parent.how_title")}</div>
            <ol style={{ margin: 0, paddingLeft: 20, lineHeight: 1.7, color: "var(--txt-sec, inherit)", fontSize: 14 }}>
              <li>{t("parent.how_1")}</li>
              <li>{t("parent.how_2")}</li>
              <li>{t("parent.how_3")}</li>
            </ol>
          </div>
        </Panel>

        <section aria-labelledby="kids-h">
          <h2 id="kids-h" className="st-h2">{t("parent.children_title")}</h2>
          {loadError && (
            <div className="adm-notice adm-notice-danger" role="alert" style={{ marginBottom: 12, display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", justifyContent: "space-between" }}>
              <span>{t("parent.load_failed")}</span>
              <Button onClick={load} style={TAP}>{t("parent.retry")}</Button>
            </div>
          )}
          {kids === null ? (
            <div style={{ display: "grid", gap: 12 }}>
              <Skeleton height={180} />
              <Skeleton height={180} />
            </div>
          ) : kids.length === 0 ? (
            !loadError && <EmptyState title={t("parent.empty_title")}>{t("parent.empty_text")}</EmptyState>
          ) : (
            <div style={{ display: "grid", gap: 16 }}>
              {kids.map((k) => (
                <ChildCard key={k.id} child={k} onRemove={() => removeChild(k)} />
              ))}
            </div>
          )}
        </section>

        <Panel title={t("parent.email_title")}>
          <p style={{ margin: 0, lineHeight: 1.6, overflowWrap: "anywhere" }}>
            {t("parent.email_text", { email })}
          </p>
        </Panel>

        <Panel title={t("parent.help")}>
          <ContactButtons topic="parent" />
        </Panel>
      </div>
      {toast}
    </>
  );
}

function ChildCard({ child, onRemove }) {
  const { t, n } = useLang();
  const last = child.last_active ? new Date(child.last_active) : null;
  const quiet = !last || Date.now() - last.getTime() > WEEK;
  const courses = Array.isArray(child.courses) ? child.courses : [];
  const grade = gradeLabel(child.grade, t, n);

  return (
    <article className="adm-panel" style={{ padding: 16, minWidth: 0 }}>
      <header style={{ display: "flex", gap: 12, alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap" }}>
        <div style={{ minWidth: 0 }}>
          <h3 style={{ margin: 0, fontSize: 18, overflowWrap: "anywhere" }}>{child.name}</h3>
          <div style={{ fontSize: 13, color: "var(--txt-dim)", marginTop: 4 }}>
            {[grade, last ? t("parent.last_active", { when: agoText(last, t, n) }) : t("parent.never_active")]
              .filter(Boolean)
              .join(" · ")}
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          {child.plan ? <Badge tone="success">{child.plan}</Badge> : <Badge>{t("parent.plan_none")}</Badge>}
          <Button variant="ghost" onClick={onRemove} aria-label={t("parent.remove_label", { name: child.name })} style={TAP}>
            {t("parent.remove")}
          </Button>
        </div>
      </header>

      {quiet && (
        <div className="adm-notice adm-notice-warn" style={{ marginTop: 12 }}>
          {last ? t("parent.nudge", { name: child.name }) : t("parent.nudge_new", { name: child.name })}
        </div>
      )}

      <h4 style={subHead}>{t("parent.this_week")}</h4>
      <div style={statGrid}>
        <Stat value={n(child.passed_7d ?? 0)} label={t("parent.passed_7d")} />
        <Stat value={n(child.tries_7d ?? 0)} label={t("parent.tries_7d")} />
        <Stat value={n(child.code_runs_7d ?? 0)} label={t("parent.code_runs_7d")} />
      </div>

      <h4 style={subHead}>{t("parent.totals")}</h4>
      <div style={statGrid}>
        <Stat value={n(Number(child.points || 0).toLocaleString("en-US"))} label={t("parent.points")} />
        <Stat value={n(child.tasks_passed ?? 0)} label={t("parent.tasks_total")} />
        <Stat value={n(child.classes_30d ?? 0)} label={t("parent.classes_30d")} />
      </div>

      <h4 style={subHead}>{t("parent.courses")}</h4>
      {courses.length === 0 ? (
        <p style={{ margin: 0, fontSize: 14, color: "var(--txt-dim)" }}>{t("parent.no_courses")}</p>
      ) : (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
          {courses.map((c, i) => (
            <li key={`${c.title}-${i}`} style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 14 }}>
              <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{c.title}</span>
              <span style={{ color: "var(--txt-dim)", whiteSpace: "nowrap" }}>{t("parent.tasks_passed_n", { n: n(c.passed ?? 0) })}</span>
            </li>
          ))}
        </ul>
      )}

      {!child.plan && (
        <div className="st-plan" style={{ marginTop: 16, marginBottom: 0, flexWrap: "wrap" }}>
          <span>
            <strong>{t("parent.upsell_title", { name: child.name })}</strong>
            <br />
            {t("parent.upsell_text", { name: child.name })}
          </span>
          <Button to="/pricing" style={TAP}>{t("parent.upsell_btn")}</Button>
        </div>
      )}
    </article>
  );
}

function Stat({ value, label }) {
  return (
    <div className="tv-kpi" style={{ padding: "10px 12px", minWidth: 0 }}>
      <div className="tv-kpi-value" style={{ fontSize: 20 }}>{value}</div>
      <div className="tv-kpi-label" style={{ fontSize: 12 }}>{label}</div>
    </div>
  );
}

const subHead = { margin: "16px 0 8px", fontSize: 13, fontWeight: 600, color: "var(--txt-sec, inherit)" };
const statGrid = { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 };
