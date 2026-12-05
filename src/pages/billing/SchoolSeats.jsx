// For teachers (or anyone) who manage a school licence: the join code, who
// holds the seats, their progress (licence_progress) and a CSV download.
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { supabase } from "../../lib/supabase";
import { fmtDate } from "../../lib/billing";
import { toCSV, downloadCSV, csvName } from "../../lib/csv";
import { useLang } from "../../i18n/LanguageContext";
import { PageHeader, Panel, Button, Badge, Dialog, EmptyState, Skeleton, useToast } from "../../components/admin/ui";
import { displayName, timeAgo, fullDate } from "../../components/admin/format";
import { CopyValue } from "../../components/billing/PayParts";
import SchoolRequestForm from "../../components/SchoolRequestForm";
import "../StudentPages.css";
import "./Billing.css";

function gradeLabel(grade, t, n) {
  if (!grade) return "";
  const m = /^class_(\d+)$/.exec(grade);
  if (m) return t("school.grade_class", { n: n(m[1]) });
  if (["university", "job_seeker", "other"].includes(grade)) return t(`school.grade_${grade}`);
  return grade;
}

export default function SchoolSeats() {
  const { user, profile } = useAuth();
  const { t, n } = useLang();
  const [licences, setLicences] = useState(null);
  const [progress, setProgress] = useState({}); // licence id -> { byUser, error }
  const [removing, setRemoving] = useState(null);
  const [downloading, setDownloading] = useState(null);
  const [pilotOpen, setPilotOpen] = useState(false);
  const [toast, showToast] = useToast();

  const loadProgress = useCallback(async (id) => {
    const { data, error } = await supabase.rpc("licence_progress", { p_licence: id });
    const list = Array.isArray(data) ? data : [];
    setProgress((p) => ({ ...p, [id]: { list, byUser: Object.fromEntries(list.map((r) => [r.id, r])), error: error?.message } }));
    return { list, error };
  }, []);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("school_licences")
      .select("id, name, seats, join_code, starts_at, ends_at, status, billing_plans(name), licence_seats(id, user_id, joined_at, profiles(full_name, email))")
      .eq("owner_id", user.id)
      .order("created_at", { ascending: false });
    if (error) showToast(error.message, "error");
    setLicences(data || []);
    (data || []).filter((l) => l.licence_seats?.length).forEach((l) => loadProgress(l.id));
  }, [user.id, showToast, loadProgress]);

  useEffect(() => {
    load();
  }, [load]);

  async function remove() {
    const { error } = await supabase.rpc("remove_licence_seat", { p_licence: removing.licence.id, p_user: removing.seat.user_id });
    setRemoving(null);
    if (error) return showToast(error.message, "error");
    showToast("Seat freed. Someone else can join with the code now.");
    load();
  }

  async function download(l) {
    setDownloading(l.id);
    const { list, error } = await loadProgress(l.id);
    setDownloading(null);
    if (error) return showToast(t("school.ss_download_error", { msg: error.message }), "error");
    const date = (d) => (d ? new Date(d).toLocaleDateString() : "");
    const csv = toCSV(list, [
      { label: t("school.col_name"), key: "name" },
      { label: t("school.col_email"), key: "email" },
      { label: t("school.col_grade"), value: (r) => gradeLabel(r.grade, t, String) },
      { label: t("school.col_joined"), value: (r) => date(r.joined_at) },
      { label: t("school.col_passed"), value: (r) => Number(r.tasks_passed) || 0 },
      { label: t("school.col_passed_7d"), value: (r) => Number(r.passed_7d) || 0 },
      { label: t("school.col_points"), value: (r) => Number(r.points) || 0 },
      { label: t("school.col_runs_7d"), value: (r) => Number(r.code_runs_7d) || 0 },
      { label: t("school.col_classes_30d"), value: (r) => Number(r.classes_30d) || 0 },
      { label: t("school.col_last_active"), value: (r) => date(r.last_active) },
      { label: t("school.col_plan"), value: (r) => r.plan || "" },
    ]);
    downloadCSV(csvName(`${l.name} progress`), csv);
  }

  return (
    <>
      <PageHeader title="School seats" description="Share the join code with your students. Each one who joins takes a seat." />
      {licences === null ? (
        <Skeleton height={200} />
      ) : licences.length === 0 ? (
        <EmptyState
          title={t("school.ss_empty_title")}
          action={<Button variant="primary" onClick={() => setPilotOpen(true)} style={{ minHeight: 44 }}>{t("school.tp_pilot_btn")}</Button>}
        >
          {t("school.ss_empty_body")}
        </EmptyState>
      ) : (
        licences.map((l) => {
          const used = l.licence_seats?.length || 0;
          const active = l.status === "active" && new Date(l.ends_at) > new Date();
          const prog = progress[l.id];
          const num = (seat, k) => {
            const r = prog?.byUser?.[seat.user_id];
            return r ? n(Number(r[k]) || 0) : "–";
          };
          return (
            <Panel
              key={l.id}
              title={l.name}
              action={<Badge tone={active ? "success" : "danger"}>{active ? `Until ${fmtDate(l.ends_at)}` : "Ended"}</Badge>}
            >
              <div className="ss-top">
                <CopyValue label="Join code" value={l.join_code} onCopied={() => showToast("Join code copied")} />
                <div className="ss-count">
                  <strong>{used}</strong> of {l.seats} seats taken · {l.billing_plans?.name}
                </div>
              </div>
              {used === 0 ? (
                <p className="pr-muted">Nobody has joined yet. Students enter the code on their My plan page.</p>
              ) : (
                <>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", marginBottom: 12 }}>
                    <Button onClick={() => download(l)} disabled={downloading === l.id} style={{ minHeight: 44 }}>
                      {downloading === l.id ? t("school.ss_downloading") : t("school.ss_download")}
                    </Button>
                    {prog?.error && <span className="adm-notice adm-notice-danger">{t("school.ss_progress_error", { msg: prog.error })}</span>}
                  </div>
                  <div className="adm-table-wrap">
                    <table className="adm-table">
                      <thead>
                        <tr>
                          <th>Student</th>
                          <th>{t("school.col_grade")}</th>
                          <th>{t("school.col_joined")}</th>
                          <th className="adm-cell-right">{t("school.col_passed")}</th>
                          <th className="adm-cell-right">{t("school.col_passed_7d")}</th>
                          <th className="adm-cell-right">{t("school.col_points")}</th>
                          <th className="adm-cell-right">{t("school.col_runs_7d")}</th>
                          <th className="adm-cell-right">{t("school.col_classes_30d")}</th>
                          <th>{t("school.col_last_active")}</th>
                          <th className="adm-cell-right">Seat</th>
                        </tr>
                      </thead>
                      <tbody>
                        {l.licence_seats.map((s) => {
                          const r = prog?.byUser?.[s.user_id];
                          return (
                            <tr key={s.id}>
                              <td className="adm-cell-primary" data-label="Student">
                                <span className="adm-person-name">{displayName(s.profiles)}</span>
                                <span className="adm-cell-muted"> {s.profiles?.email}</span>
                              </td>
                              <td data-label={t("school.col_grade")}>{gradeLabel(r?.grade, t, n) || "–"}</td>
                              <td data-label={t("school.col_joined")} title={fullDate(s.joined_at)}>{timeAgo(s.joined_at)}</td>
                              <td data-label={t("school.col_passed")} className="adm-cell-right tv-num">{num(s, "tasks_passed")}</td>
                              <td data-label={t("school.col_passed_7d")} className="adm-cell-right tv-num">{num(s, "passed_7d")}</td>
                              <td data-label={t("school.col_points")} className="adm-cell-right tv-num">{num(s, "points")}</td>
                              <td data-label={t("school.col_runs_7d")} className="adm-cell-right tv-num">{num(s, "code_runs_7d")}</td>
                              <td data-label={t("school.col_classes_30d")} className="adm-cell-right tv-num">{num(s, "classes_30d")}</td>
                              <td data-label={t("school.col_last_active")} title={fullDate(r?.last_active)}>
                                {r ? (r.last_active ? timeAgo(r.last_active) : t("school.never")) : "–"}
                              </td>
                              <td className="adm-cell-right" data-label="Seat">
                                <Button variant="ghost" onClick={() => setRemoving({ licence: l, seat: s })}>Free this seat</Button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </Panel>
          );
        })
      )}
      {removing && (
        <Dialog
          title={`Free ${displayName(removing.seat.profiles)}'s seat?`}
          onClose={() => setRemoving(null)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setRemoving(null)}>Keep</Button>
              <Button variant="danger" onClick={remove}>Free the seat</Button>
            </>
          }
        >
          <p>They lose what the school plan gives them right away. They can join again later if a seat is free.</p>
        </Dialog>
      )}
      {pilotOpen && (
        <Dialog title={t("school.tp_pilot_dialog")} onClose={() => setPilotOpen(false)} width={560}>
          <SchoolRequestForm
            compact
            initialKind="pilot"
            source="school_seats"
            defaults={{
              name: profile?.full_name || "",
              email: profile?.email || "",
              phone: profile?.phone || "",
              school: profile?.school_name || "",
              role: "teacher",
            }}
          />
        </Dialog>
      )}
      {toast}
    </>
  );
}
