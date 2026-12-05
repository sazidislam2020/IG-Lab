import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { supabase } from "../lib/supabase";
import {
  PageHeader,
  Button,
  Badge,
  EmptyState,
  Skeleton,
  Segment,
  Dialog,
  useToast,
} from "../components/admin/ui";
import { timeAgo, fullDate, ROLE_LABELS, displayName, refreshAdminCounts } from "../components/admin/format";
import "./AdminApprovals.css";

const NOT_SAVED = "Nothing was saved. Your account may not have permission to change this.";

export default function AdminApprovals() {
  const { profile } = useAuth();
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [tab, setTab] = useState("pending");
  const [roles, setRoles] = useState({}); // id -> role chosen in the row
  const [working, setWorking] = useState(null); // id, or "all"
  const [dialog, setDialog] = useState(null);
  const [toastNode, toast] = useToast();

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, email, full_name, role, status, created_at")
      .in("status", ["pending", "rejected"])
      .order("created_at", { ascending: true });
    if (error) setLoadError(error.message);
    else {
      setLoadError("");
      setPeople(data || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const pending = people.filter((p) => p.status === "pending");
  const declined = people.filter((p) => p.status === "rejected").reverse();
  const shown = tab === "pending" ? pending : declined;
  const roleFor = (p) => roles[p.id] || p.role || "student";

  async function log(action, targetId, details) {
    await supabase.from("audit_log").insert({ actor_id: profile?.id || null, action, target_user_id: targetId, details });
  }

  /** Approves or declines one person. Returns an error message or null. */
  async function decide(p, status, role) {
    const patch = { status };
    const roleChanged = status === "approved" && role && role !== p.role;
    if (roleChanged) patch.role = role;
    const { data, error } = await supabase.from("profiles").update(patch).eq("id", p.id).select("id");
    if (error) return error.message;
    if (!data?.length) return NOT_SAVED;
    await log(status === "approved" ? "approve_user" : "reject_user", p.id, { status });
    if (roleChanged) await log("assign_role", p.id, { from: p.role, new_role: role });
    return null;
  }

  async function approve(p) {
    setWorking(p.id);
    const err = await decide(p, "approved", roleFor(p));
    setWorking(null);
    if (err) return toast("Could not approve: " + err, "error");
    toast(`${displayName(p)} can now sign in as ${ROLE_LABELS[roleFor(p)].toLowerCase()}`);
    setPeople((prev) => prev.filter((x) => x.id !== p.id));
    refreshAdminCounts();
  }

  const confirmDecline = (p) =>
    setDialog({
      title: "Decline this sign-up?",
      body: (
        <p>
          <strong>{displayName(p)}</strong> ({p.email}) won't be able to use Ignite Lab. You can restore them
          later from the Declined tab.
        </p>
      ),
      label: "Decline",
      danger: true,
      run: async () => {
        const err = await decide(p, "rejected");
        if (err) return err;
        setPeople((prev) => prev.map((x) => (x.id === p.id ? { ...x, status: "rejected" } : x)));
        refreshAdminCounts();
        toast(`${displayName(p)} declined`);
        return null;
      },
    });

  const confirmApproveAll = () =>
    setDialog({
      title: `Approve all ${pending.length} sign-ups?`,
      body: (
        <>
          <p>Each person gets the role shown in their row:</p>
          <ul className="apr-confirm-list">
            {pending.map((p) => (
              <li key={p.id}>
                {displayName(p)} <span className="adm-cell-muted">as {ROLE_LABELS[roleFor(p)]}</span>
              </li>
            ))}
          </ul>
        </>
      ),
      label: "Approve all",
      run: async () => {
        setWorking("all");
        const failed = [];
        for (const p of pending) {
          const err = await decide(p, "approved", roleFor(p));
          if (err) failed.push(`${displayName(p)}: ${err}`);
        }
        setWorking(null);
        await load();
        refreshAdminCounts();
        if (failed.length) return `Some sign-ups were not approved. ${failed.join(" ")}`;
        toast("Everyone in the queue is approved");
        return null;
      },
    });

  async function restore(p) {
    setWorking(p.id);
    const err = await decide(p, "approved", p.role);
    setWorking(null);
    if (err) return toast("Could not restore: " + err, "error");
    setPeople((prev) => prev.filter((x) => x.id !== p.id));
    toast(`${displayName(p)} restored and can sign in again`);
  }

  return (
    <>
      <PageHeader
        title="Approvals"
        description="New sign-ups wait here until you let them in. Approved people are managed under Users."
        actions={<Button to="/admin/users">All users</Button>}
      />

      <div className="adm-toolbar apr-toolbar">
        <Segment
          label="Show"
          value={tab}
          onChange={setTab}
          options={[
            { value: "pending", label: "Waiting", count: pending.length },
            { value: "rejected", label: "Declined", count: declined.length },
          ]}
        />
        {tab === "pending" && pending.length > 1 && (
          <Button onClick={confirmApproveAll} disabled={working === "all"}>
            Approve all
          </Button>
        )}
      </div>

      {loadError ? (
        <div className="adm-notice adm-notice-danger">Could not load sign-ups: {loadError}</div>
      ) : loading ? (
        <div className="apr-list">
          {[0, 1, 2].map((i) => (
            <div key={i} className="apr-row"><Skeleton height={40} /></div>
          ))}
        </div>
      ) : shown.length === 0 ? (
        tab === "pending" ? (
          <EmptyState title="No one is waiting">New sign-ups appear here for review.</EmptyState>
        ) : (
          <EmptyState title="No declined sign-ups">People you decline are listed here so you can restore them.</EmptyState>
        )
      ) : (
        <ul className="apr-list">
          {shown.map((p) => (
            <li key={p.id} className="apr-row">
              <div className="adm-person apr-who">
                <span className="adm-avatar" aria-hidden="true">{displayName(p).charAt(0).toUpperCase()}</span>
                <div className="adm-person-text">
                  <div className="adm-person-name">{displayName(p)}</div>
                  <div className="adm-person-sub">{p.email}</div>
                </div>
              </div>

              <div className="apr-when" title={fullDate(p.created_at)}>
                Signed up {timeAgo(p.created_at)}
              </div>

              {tab === "pending" ? (
                <div className="apr-actions">
                  <label className="apr-role">
                    <span className="apr-role-label">Join as</span>
                    <select
                      className="adm-select"
                      value={roleFor(p)}
                      onChange={(e) => setRoles({ ...roles, [p.id]: e.target.value })}
                      disabled={working === p.id || working === "all"}
                      aria-label={`Role for ${displayName(p)}`}
                    >
                      <option value="student">Student</option>
                      <option value="teacher">Teacher</option>
                      <option value="admin">Admin</option>
                    </select>
                  </label>
                  <Button variant="ghost" className="apr-decline" onClick={() => confirmDecline(p)} disabled={working === p.id || working === "all"}>
                    Decline
                  </Button>
                  <Button variant="primary" onClick={() => approve(p)} disabled={working === p.id || working === "all"}>
                    {working === p.id ? "Approving…" : "Approve"}
                  </Button>
                </div>
              ) : (
                <div className="apr-actions">
                  <Badge tone="neutral">{ROLE_LABELS[p.role] || p.role}</Badge>
                  <Button onClick={() => restore(p)} disabled={working === p.id}>
                    {working === p.id ? "Restoring…" : "Restore access"}
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {dialog && <ConfirmDialog {...dialog} onClose={() => setDialog(null)} />}
      {toastNode}
    </>
  );
}

function ConfirmDialog({ title, body, label, danger = false, run, onClose }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const go = async () => {
    setBusy(true);
    setError("");
    const err = await run();
    setBusy(false);
    if (err) setError(err);
    else onClose();
  };
  return (
    <Dialog
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button variant={danger ? "danger" : "primary"} onClick={go} disabled={busy}>
            {busy ? "Working…" : label}
          </Button>
        </>
      }
    >
      {body}
      {error && <div className="adm-notice adm-notice-danger" style={{ marginTop: 14 }}>{error}</div>}
    </Dialog>
  );
}
