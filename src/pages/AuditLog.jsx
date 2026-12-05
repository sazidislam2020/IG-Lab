import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import { PageHeader, Badge, Button, EmptyState, Skeleton, Segment, SearchInput } from "../components/admin/ui";
import { timeAgo, fullDate, ROLE_LABELS } from "../components/admin/format";

const PAGE = 50;

const ACTIONS = {
  approve_user: { label: "Approved", tone: "success", group: "access" },
  reject_user: { label: "Declined", tone: "danger", group: "access" },
  revoke_user: { label: "Access removed", tone: "warn", group: "access" },
  assign_role: { label: "Role changed", tone: "violet", group: "roles" },
  update_name: { label: "Name changed", tone: "info", group: "account" },
  send_password_reset: { label: "Password reset sent", tone: "info", group: "account" },
  email_template_saved: { label: "Email changed", tone: "violet", group: "emails" },
  email_template_deleted: { label: "Email deleted", tone: "warn", group: "emails" },
  email_sent: { label: "Email sent", tone: "info", group: "emails" },
};

const GROUPS = [
  { value: "all", label: "Everything" },
  { value: "access", label: "Access" },
  { value: "roles", label: "Roles" },
  { value: "account", label: "Account" },
  { value: "emails", label: "Emails" },
];

const actionsIn = (group) => Object.keys(ACTIONS).filter((a) => ACTIONS[a].group === group);
const nameOf = (p) => p?.full_name?.trim() || p?.email || "";
const roleName = (r) => ROLE_LABELS[r] || r;

function describe(log) {
  const d = log.details || {};
  switch (log.action) {
    case "assign_role":
      return d.from ? `${roleName(d.from)} to ${roleName(d.new_role)}` : `Now ${roleName(d.new_role)}`;
    case "update_name":
      return d.full_name ? `Now "${d.full_name}"` : "Name cleared";
    case "send_password_reset":
      return "Reset link emailed";
    case "email_template_saved":
      return `${d.name || d.key}${d.enabled === false ? " (switched off)" : ""}`;
    case "email_template_deleted":
      return d.name || d.key || "";
    case "email_sent":
      return `${d.name || d.key} to ${d.audience === "one" ? "1 person" : `${d.count} (${d.audience})`}`;
    default:
      return "";
  }
}

export default function AuditLog() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [group, setGroup] = useState("all");
  const [query, setQuery] = useState("");

  const fetchPage = useCallback(
    async (from) => {
      let q = supabase
        .from("audit_log")
        // Two FKs point at profiles, so each embed needs its own alias.
        .select(
          "*, actor:profiles!audit_log_actor_id_fkey(email, full_name), target:profiles!audit_log_target_user_id_fkey(email, full_name)"
        )
        .order("created_at", { ascending: false })
        .range(from, from + PAGE - 1);
      if (group !== "all") q = q.in("action", actionsIn(group));
      const { data, error: err } = await q;
      if (err) {
        setError(err.message);
        return [];
      }
      setError("");
      setMore((data || []).length === PAGE);
      return data || [];
    },
    [group]
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchPage(0).then((rows) => {
      if (cancelled) return;
      setLogs(rows);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [fetchPage]);

  async function loadMore() {
    setLoadingMore(true);
    const rows = await fetchPage(logs.length);
    setLogs((prev) => [...prev, ...rows]);
    setLoadingMore(false);
  }

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter((l) =>
      [l.actor?.full_name, l.actor?.email, l.target?.full_name, l.target?.email, l.details?.target_email]
        .filter(Boolean)
        .some((s) => s.toLowerCase().includes(q))
    );
  }, [logs, query]);

  return (
    <>
      <PageHeader title="Audit log" description="Who changed whose access, role or account details, newest first." />

      <div className="adm-toolbar">
        <Segment label="Show" value={group} onChange={setGroup} options={GROUPS} />
        <SearchInput value={query} onChange={setQuery} placeholder="Search by person" label="Search by person" />
      </div>

      {error && <div className="adm-notice adm-notice-danger" style={{ marginBottom: 14 }}>Could not load the log: {error}</div>}

      {loading ? (
        <div className="adm-table-wrap" style={{ padding: 16 }}>
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} height={30} style={{ marginBottom: i < 4 ? 12 : 0 }} />
          ))}
        </div>
      ) : logs.length === 0 && !error ? (
        <EmptyState title="Nothing recorded yet">
          Approvals, role changes and account edits made from the admin pages appear here.
        </EmptyState>
      ) : (
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Action</th>
                <th>Person</th>
                <th>Change</th>
                <th>By</th>
                <th className="adm-cell-right">When</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((log) => {
                const a = ACTIONS[log.action] || { label: log.action.replace(/_/g, " "), tone: "neutral" };
                const target = nameOf(log.target) || log.details?.target_email || "Deleted account";
                return (
                  <tr key={log.id}>
                    <td className="adm-cell-primary">
                      <Badge tone={a.tone}>{a.label}</Badge>
                    </td>
                    <td data-label="Person">
                      <div className="adm-person-text">
                        <div className="adm-person-name">{target}</div>
                        {log.target?.full_name && <div className="adm-person-sub">{log.target.email}</div>}
                      </div>
                    </td>
                    <td data-label="Change" className="adm-cell-muted">{describe(log) || "—"}</td>
                    <td data-label="By">{nameOf(log.actor) || "System"}</td>
                    <td data-label="When" className="adm-cell-muted adm-cell-right" title={fullDate(log.created_at)}>
                      {timeAgo(log.created_at)}
                    </td>
                  </tr>
                );
              })}
              {shown.length === 0 && (
                <tr>
                  <td colSpan={5} className="adm-cell-muted" style={{ textAlign: "center", padding: 24 }}>
                    {query ? `No entries for "${query}" in what's loaded.` : "No entries of this kind."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          {(more || logs.length > 0) && (
            <div className="adm-table-foot">
              <span>
                {query ? `${shown.length} of ${logs.length} loaded entries` : `${logs.length} entries${more ? " loaded" : ""}`}
              </span>
              {more && (
                <Button onClick={loadMore} disabled={loadingMore}>
                  {loadingMore ? "Loading…" : "Load older"}
                </Button>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}
