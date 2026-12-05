import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { supabase } from "../lib/supabase";
import { useSubscription } from "../hooks/useSubscription";
import { loadCourses } from "../lib/studentData";
import { PageHeader, Panel, Button, Skeleton, Switch, Field, useToast } from "../components/admin/ui";
import { fullDate } from "../components/admin/format";
import { useLang } from "../i18n/LanguageContext";
import { Progress, MyResult } from "../components/StudentBits";
import DesignedCertificate from "../components/design/DesignedCertificate";
import "./TeacherPages.css";
import "./StudentPages.css";

const PAGE = 20;
const TAP = { minHeight: 44 };
const GRADES = [...Array.from({ length: 12 }, (_, i) => `class_${i + 1}`), "university", "job_seeker", "other"];
const TYPES = ["student", "parent", "teacher", "school"];
const locale = (lang) => (lang === "bn" ? "bn-BD" : undefined);
const num = (v, n) => n(Number(v || 0).toLocaleString("en-US"));

/** "2 days ago" in the current language. */
function agoText(date, t, n) {
  const mins = Math.floor((Date.now() - new Date(date).getTime()) / 60000);
  if (mins < 1) return t("app.ago_now");
  if (mins < 60) return t("app.ago_min", { n: n(mins) });
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return hrs === 1 ? t("app.ago_hour") : t("app.ago_hours", { n: n(hrs) });
  const days = Math.floor(hrs / 24);
  if (days < 30) return days === 1 ? t("app.ago_yesterday") : t("app.ago_days", { n: n(days) });
  return new Date(date).toLocaleDateString();
}

function gradeLabel(g, t, n) {
  const m = /^class_(\d+)$/.exec(g || "");
  if (m) return t("app.grade_class", { n: n(m[1]) });
  return t(`app.grade_${g}`);
}

export default function StudentProfile() {
  const { user, profile, isAdmin, isSuperAdmin, isTeacher, accountType } = useAuth();
  const { t, n, lang } = useLang();
  const [toast, showToast] = useToast();
  const { subscription, isPaid, loading: subLoading } = useSubscription(user?.id);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [shown, setShown] = useState(PAGE);

  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    (async () => {
      const [courses, points, subs, certs] = await Promise.all([
        loadCourses(user.id),
        supabase.from("points_ledger").select("points").eq("user_id", user.id),
        supabase
          .from("submissions")
          .select("id, task_id, language, passed, graded_by, points_awarded, created_at, tasks!submissions_task_id_fkey(title)")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false }),
        supabase.from("certificates").select("*").eq("user_id", user.id).order("earned_at", { ascending: false }),
      ]);
      if (cancelled) return;
      const err = courses.error || points.error || subs.error || certs.error;
      if (err) setError(err.message);
      const courseOfTask = {};
      for (const c of courses.courses) for (const m of c.modules) for (const t of m.tasks) courseOfTask[t.id] = c.title;
      setData({
        mine: courses.courses.filter((c) => courses.enrolled.has(c.id)),
        passedCount: courses.passed.size,
        points: (points.data || []).reduce((s, p) => s + (Number(p.points) || 0), 0),
        subs: (subs.data || []).map((s) => ({ ...s, course: courseOfTask[s.task_id] })),
        certs: certs.data || [],
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const email = profile?.email || user?.email || "";
  const name = profile?.full_name?.trim() || email.split("@")[0] || "?";
  const roleKey = isSuperAdmin ? "role_super_admin" : isAdmin ? "role_admin" : isTeacher ? "role_teacher" : `type_${accountType}`;
  const showParentSection = !isAdmin && !isTeacher && accountType === "student";

  return (
    <>
      <PageHeader
        title={
          <span className="st-profile-head">
            <span className="adm-avatar st-profile-avatar" aria-hidden="true">{name.charAt(0).toUpperCase()}</span>
            <span>{name}</span>
          </span>
        }
        description={
          <>
            {email}
            {profile && `, ${t(`app.${roleKey}`)}`}
            {profile?.created_at && `, ${t("app.joined", { date: new Date(profile.created_at).toLocaleDateString(locale(lang), { month: "long", year: "numeric" }) })}`}
          </>
        }
      />

      {error && <div className="adm-notice adm-notice-danger" style={{ marginBottom: 14 }}>{t("app.some_data_failed", { error })}</div>}

      <div className="tv-grid" style={showParentSection ? undefined : { gridTemplateColumns: "minmax(0, 640px)" }}>
        {profile && <DetailsForm key={profile.id} profile={profile} showToast={showToast} />}
        {showParentSection && profile && <ParentSection profile={profile} showToast={showToast} />}
      </div>

      {!data ? (
        <>
          <div className="tv-kpis">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="tv-kpi">
                <Skeleton width={60} height={26} />
                <Skeleton width={100} height={12} style={{ marginTop: 10 }} />
              </div>
            ))}
          </div>
          <Skeleton height={200} />
        </>
      ) : (
        <>
          <div className="tv-kpis">
            <Kpi value={num(data.points, n)} label={t("app.kpi_points")} />
            <Kpi value={n(data.passedCount)} label={t("app.kpi_tasks_passed")} />
            <Kpi value={n(data.subs.length)} label={t("app.kpi_submissions")} />
            <Kpi value={n(data.certs.length)} label={data.certs.length === 1 ? t("app.kpi_certificate") : t("app.kpi_certificates")} />
          </div>

          <div className="tv-grid">
            <Panel title={t("app.your_courses")} action={<Link className="adm-link" to="/courses">{t("app.all_courses")}</Link>} bodyClassName="tv-flush">
              {data.mine.length === 0 ? (
                <div className="tv-clear tv-quiet">
                  {t("app.not_joined")} <Link className="adm-link" to="/courses">{t("app.browse_courses")}</Link>
                </div>
              ) : (
                <ul className="tv-list">
                  {data.mine.map((c) => (
                    <li key={c.id}>
                      <Link to={`/courses/${c.id}`} className="tv-list-row">
                        <span className="tv-list-main st-grow">
                          <span className="tv-list-title">{c.title}</span>
                          <span className="tv-list-sub">{c.pct === 100 ? t("app.completed") : t("app.tasks_of", { done: n(c.done), total: n(c.total) })}</span>
                          <Progress pct={c.pct} />
                        </span>
                        <span className="st-pct">{n(c.pct)}%</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel title={t("app.plan")}>
              {subLoading ? (
                <Skeleton height={40} />
              ) : isPaid && subscription ? (
                <>
                  <div className="st-plan-name">{subscription.plan_name}</div>
                  <p className="st-plan-note">
                    {subscription.expires_at
                      ? t("app.plan_active_until", { date: new Date(subscription.expires_at).toLocaleDateString(locale(lang)) })
                      : t("app.plan_active")}
                  </p>
                  <Button to="/my-plan" style={TAP}>{t("app.my_plan")}</Button>
                </>
              ) : (
                <>
                  <div className="st-plan-name">{t("app.plan_free")}</div>
                  <p className="st-plan-note">{t("app.plan_free_note")}</p>
                  <Button to="/pricing" style={TAP}>{t("app.see_plans")}</Button>
                </>
              )}
            </Panel>
          </div>

          {data.certs.length > 0 && (
            <section className="tv-section">
              <h2 className="st-h2">{t("app.certificates")}</h2>
              <div className="st-certs">
                {data.certs.map((cert) => (
                  <div key={cert.id} className="st-cert-card">
                    <div className="st-cert-name">{cert.course_name}</div>
                    <div className="st-cert-date">{t("app.earned", { date: new Date(cert.earned_at).toLocaleDateString(locale(lang)) })}</div>
                    <DesignedCertificate certificate={cert} profile={profile} width={280} />
                  </div>
                ))}
              </div>
            </section>
          )}

          <Panel title={t("app.your_work")} bodyClassName="tv-flush" className="tv-section">
            {data.subs.length === 0 ? (
              <div className="tv-clear tv-quiet">{t("app.work_empty")}</div>
            ) : (
              <>
                <table className="adm-table">
                  <thead>
                    <tr>
                      <th>{t("app.col_task")}</th>
                      <th>{t("app.col_result")}</th>
                      <th className="adm-cell-right">{t("app.col_handed_in")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.subs.slice(0, shown).map((s) => (
                      <tr key={s.id}>
                        <td className="adm-cell-primary">
                          <Link className="tv-plain-link adm-person-name" to={`/tasks/${s.task_id}`}>{s.tasks?.title || t("app.task_fallback")}</Link>
                          <div className="tv-row-sub">
                            {s.course && <span>{s.course}</span>}
                            {s.language && <span className="tv-lang">{s.language}</span>}
                          </div>
                        </td>
                        <td data-label={t("app.col_result")}><MyResult sub={s} /></td>
                        <td data-label={t("app.col_handed_in")} className="adm-cell-muted adm-cell-right" title={fullDate(s.created_at)}>{agoText(s.created_at, t, n)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="adm-table-foot">
                  <span>{data.subs.length === 1 ? t("app.submissions_one") : t("app.submissions_many", { n: n(data.subs.length) })}</span>
                  {data.subs.length > shown && <Button variant="ghost" onClick={() => setShown((v) => v + PAGE)} style={TAP}>{t("app.show_more")}</Button>}
                </div>
              </>
            )}
          </Panel>
        </>
      )}
      {toast}
    </>
  );
}

/** Name, who you are, class, phone, school. Saved with update_my_details(). */
function DetailsForm({ profile, showToast }) {
  const { refreshProfile } = useAuth();
  const { t, n } = useLang();
  const [form, setForm] = useState({
    full_name: profile.full_name || "",
    account_type: TYPES.includes(profile.account_type) ? profile.account_type : "student",
    grade: profile.grade || "",
    phone: profile.phone || "",
    school_name: profile.school_name || "",
  });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function save(e) {
    e.preventDefault();
    if (!form.full_name.trim()) {
      setMsg({ tone: "danger", text: t("app.name_required") });
      return;
    }
    setSaving(true);
    setMsg(null);
    const p = { ...form };
    if (p.account_type !== "student") delete p.grade;
    const { error } = await supabase.rpc("update_my_details", { p });
    setSaving(false);
    if (error) {
      setMsg({ tone: "danger", text: t("app.save_failed", { error: error.message }) });
      return;
    }
    showToast(t("app.saved"));
    await refreshProfile?.();
  }

  return (
    <Panel title={t("app.details_title")}>
      <form onSubmit={save} noValidate>
        <Field label={t("app.details_name")}>
          {(id) => <input id={id} className="adm-input" style={TAP} value={form.full_name} onChange={set("full_name")} autoComplete="name" required />}
        </Field>
        <Field label={t("app.details_iam")}>
          {(id) => (
            <select id={id} className="adm-select" style={TAP} value={form.account_type} onChange={set("account_type")}>
              {TYPES.map((v) => <option key={v} value={v}>{t(`app.type_${v}`)}</option>)}
            </select>
          )}
        </Field>
        {form.account_type === "student" && (
          <Field label={t("app.details_class")}>
            {(id) => (
              <select id={id} className="adm-select" style={TAP} value={form.grade} onChange={set("grade")}>
                <option value="">{t("app.grade_choose")}</option>
                {GRADES.map((g) => <option key={g} value={g}>{gradeLabel(g, t, n)}</option>)}
              </select>
            )}
          </Field>
        )}
        <Field label={`${t("app.details_phone")} (${t("common.optional")})`} help={t("app.details_phone_help")}>
          {(id) => <input id={id} className="adm-input" style={TAP} type="tel" inputMode="tel" autoComplete="tel" value={form.phone} onChange={set("phone")} placeholder="01XXXXXXXXX" />}
        </Field>
        <Field label={`${t("app.details_school")} (${t("common.optional")})`}>
          {(id) => <input id={id} className="adm-input" style={TAP} value={form.school_name} onChange={set("school_name")} autoComplete="organization" />}
        </Field>
        {msg && <div className={`adm-notice adm-notice-${msg.tone}`} role="alert" style={{ marginTop: 14 }}>{msg.text}</div>}
        <div style={{ marginTop: 16 }}>
          <Button variant="primary" type="submit" disabled={saving} style={TAP}>
            {saving ? t("app.saving") : t("app.save_details")}
          </Button>
        </div>
      </form>
    </Panel>
  );
}

/** The parent code, linked parents and the weekly report email. Students only. */
function ParentSection({ profile, showToast }) {
  const { user, refreshProfile } = useAuth();
  const { t, lang } = useLang();
  const [code, setCode] = useState(profile.parent_code || "");
  const [parents, setParents] = useState(null);
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState(profile.parent_email || "");
  const [reports, setReports] = useState(profile.parent_reports !== false);
  const [emailMsg, setEmailMsg] = useState(null);

  useEffect(() => {
    if (profile.parent_code) setCode(profile.parent_code);
  }, [profile.parent_code]);

  const loadParents = useCallback(async () => {
    const { data, error } = await supabase.rpc("my_parents");
    setParents(error ? [] : Array.isArray(data) ? data : []);
  }, []);

  useEffect(() => {
    loadParents();
  }, [loadParents]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      showToast(t("app.fp_copied"));
    } catch {
      showToast(t("app.fp_copy_failed"), "error");
    }
  }

  async function newCode() {
    if (!window.confirm(t("app.fp_new_warn"))) return;
    setBusy(true);
    const { data, error } = await supabase.rpc("new_parent_code");
    setBusy(false);
    if (error) {
      showToast(t("app.save_failed", { error: error.message }), "error");
      return;
    }
    if (data) setCode(String(data));
    showToast(t("app.fp_new_done"));
    loadParents();
    await refreshProfile?.();
  }

  async function removeParent(p) {
    if (!window.confirm(t("app.fp_remove_confirm", { name: p.name }))) return;
    const { error } = await supabase.from("parent_links").delete().eq("parent_id", p.parent_id).eq("student_id", user.id);
    if (error) {
      showToast(t("app.save_failed", { error: error.message }), "error");
      return;
    }
    setParents((list) => (list || []).filter((x) => x.parent_id !== p.parent_id));
    showToast(t("app.fp_removed"));
  }

  async function saveReports(next) {
    const clean = email.trim();
    if (clean && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setEmailMsg({ tone: "danger", text: t("app.bad_email") });
      return;
    }
    setEmailMsg(null);
    const { error } = await supabase.rpc("update_my_details", { p: { parent_email: clean, parent_reports: next } });
    if (error) {
      setEmailMsg({ tone: "danger", text: t("app.save_failed", { error: error.message }) });
      return;
    }
    setReports(next);
    showToast(t("app.saved"));
    await refreshProfile?.();
  }

  return (
    <Panel title={t("app.fp_title")}>
      <p style={{ marginTop: 0, lineHeight: 1.6 }}>{t("app.fp_intro")}</p>
      <div className="adm-label">{t("app.fp_code_label")}</div>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
        <span
          style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: 30, fontWeight: 700, letterSpacing: "0.14em", overflowWrap: "anywhere" }}
          aria-live="polite"
        >
          {code || "–"}
        </span>
        <Button onClick={copy} disabled={!code} style={TAP}>{t("app.fp_copy")}</Button>
      </div>
      <Button variant="ghost" onClick={newCode} disabled={busy} style={{ ...TAP, marginTop: 10 }}>
        {t("app.fp_new_code")}
      </Button>

      <h3 style={{ fontSize: 14, margin: "20px 0 8px" }}>{t("app.fp_parents")}</h3>
      {parents === null ? (
        <Skeleton height={44} />
      ) : parents.length === 0 ? (
        <p style={{ margin: 0, color: "var(--txt-dim)", fontSize: 14 }}>{t("app.fp_no_parents")}</p>
      ) : (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 6 }}>
          {parents.map((p) => (
            <li key={p.parent_id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
              <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>
                {p.name}
                {p.since && (
                  <span style={{ color: "var(--txt-dim)", fontSize: 13 }}>
                    {" · "}
                    {t("app.fp_since", { date: new Date(p.since).toLocaleDateString(locale(lang)) })}
                  </span>
                )}
              </span>
              <Button variant="ghost" onClick={() => removeParent(p)} aria-label={t("app.fp_remove_label", { name: p.name })} style={TAP}>
                {t("app.fp_remove")}
              </Button>
            </li>
          ))}
        </ul>
      )}

      <div style={{ marginTop: 20 }}>
        <Field label={t("app.fp_email_label")} help={t("app.fp_email_help")}>
          {(id) => (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <input
                id={id}
                className="adm-input"
                type="email"
                inputMode="email"
                autoComplete="off"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                style={{ ...TAP, flex: "1 1 200px", width: "auto", minWidth: 0 }}
              />
              <Button onClick={() => saveReports(reports)} style={TAP}>{t("app.fp_save_email")}</Button>
            </div>
          )}
        </Field>
        {emailMsg && <div className={`adm-notice adm-notice-${emailMsg.tone}`} role="alert" style={{ marginTop: 10 }}>{emailMsg.text}</div>}
        <div style={{ marginTop: 12, minHeight: 44, display: "flex", alignItems: "center" }}>
          <Switch checked={reports} onChange={(v) => saveReports(v)} label={t("app.fp_reports_on")} />
        </div>
      </div>
    </Panel>
  );
}

function Kpi({ value, label }) {
  return (
    <div className="tv-kpi">
      <div className="tv-kpi-value">{value}</div>
      <div className="tv-kpi-label">{label}</div>
    </div>
  );
}
