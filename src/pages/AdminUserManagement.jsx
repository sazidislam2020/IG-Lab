import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import { refreshAdminCounts } from "../components/admin/format";
import { useAuth } from "../contexts/AuthContext";
import {
  PageHeader,
  Button,
  Badge,
  EmptyState,
  Skeleton,
  Segment,
  SearchInput,
  Field,
  Dialog,
  useToast,
} from "../components/admin/ui";

const PAGE_SIZE = 20;

const ROLE_LABEL = {
  student: "Student",
  teacher: "Teacher",
  admin: "Admin",
  super_admin: "Super admin",
};
const ROLE_TONE = { student: "neutral", teacher: "info", admin: "violet", super_admin: "violet" };
const STATUS_LABEL = { approved: "Active", pending: "Pending", rejected: "No access" };
const STATUS_TONE = { approved: "success", pending: "warn", rejected: "danger" };

function displayName(u) {
  return u.full_name?.trim() || u.email?.split("@")[0] || "Unnamed";
}

export default function AdminUserManagement() {
  const { profile } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [selectedId, setSelectedId] = useState(null);
  const [toast, showToast] = useToast();

  const fetchUsers = useCallback(async () => {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, email, full_name, role, status, created_at")
      .order("created_at", { ascending: false });
    if (error) setLoadError(error.message);
    else {
      setLoadError("");
      setUsers(data || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  // Reset to the first page whenever the filters change.
  useEffect(() => {
    setPage(0);
  }, [roleFilter, statusFilter, search]);

  const roleCounts = useMemo(() => {
    const c = { all: users.length, student: 0, teacher: 0, admins: 0 };
    for (const u of users) {
      if (u.role === "student") c.student += 1;
      else if (u.role === "teacher") c.teacher += 1;
      else c.admins += 1;
    }
    return c;
  }, [users]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter === "admins" ? !["admin", "super_admin"].includes(u.role) : roleFilter !== "all" && u.role !== roleFilter)
        return false;
      if (statusFilter !== "all" && u.status !== statusFilter) return false;
      if (q && !u.email?.toLowerCase().includes(q) && !u.full_name?.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [users, roleFilter, statusFilter, search]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageRows = filtered.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);
  const selected = users.find((u) => u.id === selectedId) || null;
  const closeDialog = useCallback(() => setSelectedId(null), []);

  return (
    <>
      <PageHeader
        title="Users"
        description="Every account on the platform. Open an account to rename it, change its role or access, or send a password reset."
      />

      <div className="adm-toolbar">
        <SearchInput value={search} onChange={setSearch} placeholder="Search name or email" label="Search users" />
        <Segment
          label="Filter by role"
          value={roleFilter}
          onChange={setRoleFilter}
          options={[
            { value: "all", label: "All", count: roleCounts.all },
            { value: "student", label: "Students", count: roleCounts.student },
            { value: "teacher", label: "Teachers", count: roleCounts.teacher },
            { value: "admins", label: "Admins", count: roleCounts.admins },
          ]}
        />
        <select
          className="adm-select"
          style={{ width: "auto" }}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by access"
        >
          <option value="all">Any access</option>
          <option value="approved">Active</option>
          <option value="pending">Pending</option>
          <option value="rejected">No access</option>
        </select>
      </div>

      {loadError ? (
        <div className="adm-table-wrap">
          <EmptyState
            title="Users didn't load"
            action={
              <Button
                onClick={() => {
                  setLoading(true);
                  fetchUsers();
                }}
              >
                Try again
              </Button>
            }
          >
            {loadError}
          </EmptyState>
        </div>
      ) : (
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Role</th>
                <th>Access</th>
                <th>Joined</th>
                <th className="adm-cell-right">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {loading
                ? [0, 1, 2, 3, 4].map((i) => (
                    <tr key={i}>
                      <td colSpan={5}>
                        <Skeleton height={18} width={`${70 - i * 8}%`} />
                      </td>
                    </tr>
                  ))
                : pageRows.map((u) => (
                    <tr key={u.id}>
                      <td className="adm-cell-primary">
                        <div className="adm-person">
                          <span className="adm-avatar" aria-hidden="true">
                            {displayName(u).charAt(0).toUpperCase()}
                          </span>
                          <div className="adm-person-text">
                            <div className="adm-person-name">
                              {displayName(u)}
                              {u.id === profile?.id && <span className="adm-cell-muted"> (you)</span>}
                            </div>
                            <div className="adm-person-sub">{u.email}</div>
                          </div>
                        </div>
                      </td>
                      <td data-label="Role">
                        <Badge tone={ROLE_TONE[u.role]}>{ROLE_LABEL[u.role] || u.role}</Badge>
                      </td>
                      <td data-label="Access">
                        <Badge tone={STATUS_TONE[u.status]}>{STATUS_LABEL[u.status] || u.status}</Badge>
                      </td>
                      <td data-label="Joined" className="adm-cell-muted">
                        {new Date(u.created_at).toLocaleDateString(undefined, {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>
                      <td className="adm-cell-right">
                        <Button onClick={() => setSelectedId(u.id)} aria-label={`Manage ${displayName(u)}`}>
                          Manage
                        </Button>
                      </td>
                    </tr>
                  ))}
            </tbody>
          </table>

          {!loading && filtered.length === 0 && (
            <EmptyState title="No users match">Try a different search or filter.</EmptyState>
          )}

          {!loading && filtered.length > 0 && (
            <div className="adm-table-foot">
              <span>
                {page * PAGE_SIZE + 1}–{Math.min(filtered.length, (page + 1) * PAGE_SIZE)} of {filtered.length}
              </span>
              {pageCount > 1 && (
                <span style={{ display: "flex", gap: 6 }}>
                  <Button disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
                    Previous
                  </Button>
                  <Button disabled={page >= pageCount - 1} onClick={() => setPage((p) => p + 1)}>
                    Next
                  </Button>
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {selected && (
        <ManageUserDialog
          user={selected}
          isSelf={selected.id === profile?.id}
          actorId={profile?.id}
          onClose={closeDialog}
          onChanged={async (message) => {
            await fetchUsers();
            showToast(message);
          }}
          onError={(message) => showToast(message, "error")}
        />
      )}

      {toast}
    </>
  );
}

function ManageUserDialog({ user, isSelf, actorId, onClose, onChanged, onError }) {
  const [name, setName] = useState(user.full_name || "");
  const [role, setRole] = useState(user.role);
  const [busy, setBusy] = useState(null);
  const [confirmRevoke, setConfirmRevoke] = useState(false);

  // Keep the form in step if the row is refreshed underneath us.
  useEffect(() => {
    setName(user.full_name || "");
    setRole(user.role);
  }, [user.full_name, user.role]);

  // Best-effort audit entry — never blocks or fails the action itself.
  async function logAction(action, details) {
    try {
      await supabase
        .from("audit_log")
        .insert({ actor_id: actorId || null, action, target_user_id: user.id, details });
    } catch (_e) {
      /* audit write is non-critical */
    }
  }

  async function run(key, fn) {
    setBusy(key);
    try {
      await fn();
    } finally {
      setBusy(null);
    }
  }

  const saveName = () =>
    run("name", async () => {
      const value = name.trim();
      const { error } = await supabase.from("profiles").update({ full_name: value || null }).eq("id", user.id);
      if (error) return onError(`Name not saved: ${error.message}`);
      await logAction("update_name", { full_name: value || null });
      await onChanged("Name saved");
    });

  const saveRole = () =>
    run("role", async () => {
      const { error } = await supabase.from("profiles").update({ role }).eq("id", user.id);
      if (error) return onError(`Role not changed: ${error.message}`);
      await logAction("assign_role", { from: user.role, new_role: role });
      await onChanged(`Role changed to ${ROLE_LABEL[role]}`);
    });

  const setStatus = (status, action, message) =>
    run(status, async () => {
      const { error } = await supabase.from("profiles").update({ status }).eq("id", user.id);
      if (error) return onError(`Access not changed: ${error.message}`);
      await logAction(action, { status });
      refreshAdminCounts();
      setConfirmRevoke(false);
      await onChanged(message);
    });

  const sendReset = () =>
    run("reset", async () => {
      // The admin API needs the service_role key (never shipped to the
      // browser), so this sends Supabase's own password-reset email instead.
      const { error } = await supabase.auth.resetPasswordForEmail(user.email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) return onError(`Email not sent: ${error.message}`);
      await logAction("send_password_reset", {});
      await onChanged(`Password-reset email sent to ${user.email}`);
    });

  const nameChanged = name.trim() !== (user.full_name || "").trim();

  return (
    <Dialog title={displayName(user)} onClose={onClose} width={500}>
      <p className="adm-cell-muted" style={{ marginTop: -6, marginBottom: 16 }}>
        {user.email}
      </p>

      <div className="adm-dialog-section">
        <Field label="Full name" help="Shown on rosters, review screens and certificates.">
          {(id) => (
            <div style={{ display: "flex", gap: 8 }}>
              <input
                id={id}
                className="adm-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Nusrat Jahan"
              />
              <Button variant="primary" disabled={!nameChanged || busy} onClick={saveName}>
                {busy === "name" ? "Saving…" : "Save"}
              </Button>
            </div>
          )}
        </Field>
      </div>

      <div className="adm-dialog-section">
        <Field
          label="Role"
          help={isSelf ? "You can't change your own role." : "Takes effect the next time they load a page."}
        >
          {(id) => (
            <div style={{ display: "flex", gap: 8 }}>
              <select
                id={id}
                className="adm-select"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                disabled={isSelf}
              >
                {Object.entries(ROLE_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              <Button variant="primary" disabled={isSelf || role === user.role || busy} onClick={saveRole}>
                {busy === "role" ? "Changing…" : "Change role"}
              </Button>
            </div>
          )}
        </Field>
      </div>

      <div className="adm-dialog-section">
        <div className="adm-label">Access</div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <Badge tone={STATUS_TONE[user.status]}>{STATUS_LABEL[user.status]}</Badge>
          {isSelf ? (
            <span className="adm-help" style={{ marginTop: 0 }}>
              You can't change your own access.
            </span>
          ) : user.status === "pending" ? (
            <span style={{ display: "flex", gap: 8 }}>
              <Button
                variant="danger"
                disabled={!!busy}
                onClick={() => setStatus("rejected", "reject_user", "Account rejected")}
              >
                Reject
              </Button>
              <Button
                variant="primary"
                disabled={!!busy}
                onClick={() => setStatus("approved", "approve_user", "Account approved")}
              >
                {busy === "approved" ? "Approving…" : "Approve"}
              </Button>
            </span>
          ) : user.status === "rejected" ? (
            <Button
              variant="primary"
              disabled={!!busy}
              onClick={() => setStatus("approved", "approve_user", "Access restored")}
            >
              {busy === "approved" ? "Restoring…" : "Restore access"}
            </Button>
          ) : confirmRevoke ? (
            <span style={{ display: "flex", gap: 8 }}>
              <Button onClick={() => setConfirmRevoke(false)}>Keep access</Button>
              <Button
                variant="danger"
                disabled={!!busy}
                onClick={() => setStatus("rejected", "revoke_user", "Access removed")}
              >
                {busy === "rejected" ? "Removing…" : "Yes, remove access"}
              </Button>
            </span>
          ) : (
            <Button variant="danger" onClick={() => setConfirmRevoke(true)}>
              Remove access
            </Button>
          )}
        </div>
        {confirmRevoke && (
          <p className="adm-help">
            They won&apos;t be able to sign in. Their account and work are kept, and you can restore access later.
          </p>
        )}
      </div>

      <div className="adm-dialog-section">
        <div className="adm-label">Password</div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <span className="adm-help" style={{ marginTop: 0, flex: "1 1 200px" }}>
            Emails them a link to set a new password. You never see their password.
          </span>
          <Button disabled={!!busy} onClick={sendReset}>
            {busy === "reset" ? "Sending…" : "Send reset email"}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
