import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../../lib/supabase";
import { PageHeader, Button, Badge, EmptyState, Skeleton, Segment, SearchInput, Dialog, Field, useToast } from "../../components/admin/ui";
import { timeAgo, fullDate, displayName, refreshAdminCounts } from "../../components/admin/format";
import Icon from "../../components/Icon";
import "../TeacherPages.css";
import "../StudentPages.css";

// Manual payments: students send mobile money and submit the transaction
// ID; an admin checks it against the account and confirms or rejects.
// review_payment_request() does the rest (plan or certificate, payments
// row, audit log) and the student gets an email either way.

const taka = (n, cur = "BDT") => (cur === "USD" ? `$${Number(n).toLocaleString()}` : `৳${Number(n).toLocaleString()}`);
const itemLabel = (r) =>
  r.kind === "plan" ? `${r.plan_name} plan` : r.kind === "subscription" ? r.plan_name : `Certificate, ${r.courses?.title || "course"}`;

export default function AdminPayments() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("pending");
  const [query, setQuery] = useState("");
  const [deciding, setDeciding] = useState(null); // { row, approve }
  const [toast, showToast] = useToast();

  const load = useCallback(async () => {
    const { data, error: err } = await supabase
      .from("payment_requests")
      .select(
        "id, kind, plan_name, course_id, amount, currency, method, payer_number, transaction_id, proof_path, status, admin_note, created_at, reviewed_at, courses(title), student:profiles!payment_requests_user_id_fkey(id, full_name, email)"
      )
      .order("created_at", { ascending: false })
      .limit(500);
    setError(err ? err.message : "");
    setRows(data || []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const groups = useMemo(() => {
    const all = rows || [];
    return {
      pending: all.filter((r) => r.status === "pending").reverse(), // oldest first: first come, first confirmed
      approved: all.filter((r) => r.status === "approved"),
      rejected: all.filter((r) => r.status === "rejected"),
    };
  }, [rows]);

  const shown = useMemo(() => {
    const list = groups[tab] || [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((r) =>
      [r.transaction_id, r.payer_number, r.student?.full_name, r.student?.email, itemLabel(r)].join(" ").toLowerCase().includes(q)
    );
  }, [groups, tab, query]);

  // Open the tab during the click (popup blockers refuse tabs opened after
  // an await), then point it at a 5-minute signed link.
  async function openProof(path) {
    const win = window.open("about:blank", "_blank");
    if (win) win.opener = null;
    const { data, error: err } = await supabase.storage.from("payment-proofs").createSignedUrl(path, 300);
    if (err || !data?.signedUrl) {
      win?.close();
      return showToast(`Couldn't open the proof${err ? `: ${err.message}` : ""}`, "error");
    }
    if (win) win.location.href = data.signedUrl;
    else window.location.assign(data.signedUrl);
  }

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      showToast("Transaction ID copied");
    } catch {
      /* ignore */
    }
  }

  const totalPending = groups.pending.reduce((s, r) => s + Number(r.amount || 0), 0);

  return (
    <>
      <PageHeader
        title="Payments"
        description="Students pay by mobile money and send the transaction ID. Check each one against your account before you confirm it."
      />

      {error && <div className="adm-notice adm-notice-danger" style={{ marginBottom: 14 }}>Couldn't load payments: {error}</div>}

      {!rows ? (
        <>
          <Skeleton height={36} width={320} style={{ marginBottom: 16 }} />
          {[0, 1, 2].map((i) => <Skeleton key={i} height={64} style={{ marginBottom: 10 }} />)}
        </>
      ) : (
        <>
          <div className="adm-toolbar">
            <Segment
              label="Show"
              value={tab}
              onChange={setTab}
              options={[
                { value: "pending", label: "To confirm", count: groups.pending.length },
                { value: "approved", label: "Confirmed", count: groups.approved.length },
                { value: "rejected", label: "Rejected", count: groups.rejected.length },
              ]}
            />
            <SearchInput value={query} onChange={setQuery} placeholder="Transaction ID, number or name" label="Search payments" />
          </div>

          {tab === "pending" && groups.pending.length > 0 && (
            <p className="adm-help" style={{ margin: "0 0 12px" }}>
              {groups.pending.length} payment{groups.pending.length === 1 ? "" : "s"} worth {taka(totalPending)} waiting. Oldest first.
            </p>
          )}

          {shown.length === 0 ? (
            <EmptyState title={query ? "No payment matches" : tab === "pending" ? "Nothing to confirm" : tab === "approved" ? "No confirmed payments yet" : "No rejected payments"}>
              {!query && tab === "pending" && "New payments show up here, and every admin gets an email when one arrives."}
            </EmptyState>
          ) : (
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>For</th>
                    <th className="adm-cell-right">Amount</th>
                    <th>Paid from</th>
                    <th>Transaction ID</th>
                    <th>{tab === "pending" ? "Sent" : "Reviewed"}</th>
                    <th className="adm-cell-right"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r) => (
                    <tr key={r.id}>
                      <td className="adm-cell-primary st-pay-who">
                        <div className="adm-person-text">
                          <div className="adm-person-name">{displayName(r.student)}</div>
                          <div className="adm-person-sub">{r.student?.email}</div>
                        </div>
                      </td>
                      <td data-label="For">{itemLabel(r)}</td>
                      <td data-label="Amount" className="adm-cell-right tv-num st-pay-amount-cell">{taka(r.amount, r.currency)}</td>
                      <td data-label="Paid from" className="tv-num">
                        <div className="st-pay-payer">
                          <div>{r.payer_number}</div>
                          <div className="adm-person-sub">{r.method}</div>
                        </div>
                      </td>
                      <td data-label="Transaction ID">
                        <button type="button" className="st-pay-trx st-pay-mono" onClick={() => copy(r.transaction_id)} title="Copy transaction ID">
                          {r.transaction_id}
                        </button>
                      </td>
                      <td className="st-pay-when" data-label={tab === "pending" ? "Sent" : "Reviewed"} title={fullDate(tab === "pending" ? r.created_at : r.reviewed_at)}>
                        {timeAgo(tab === "pending" ? r.created_at : r.reviewed_at)}
                        {r.admin_note && <div className="st-pay-note">{r.admin_note}</div>}
                      </td>
                      <td className="adm-cell-right st-pay-actions-cell">
                        <div className="st-pay-row-actions">
                          {r.proof_path && (
                            <Button variant="ghost" onClick={() => openProof(r.proof_path)}>
                              <Icon name="eye" size={14} /> Proof
                            </Button>
                          )}
                          {r.status === "pending" ? (
                            <>
                              <Button variant="ghost" className="st-danger-text" onClick={() => setDeciding({ row: r, approve: false })}>Reject</Button>
                              <Button variant="primary" onClick={() => setDeciding({ row: r, approve: true })}>Confirm</Button>
                            </>
                          ) : (
                            <Badge tone={r.status === "approved" ? "success" : "danger"}>{r.status === "approved" ? "Confirmed" : "Rejected"}</Badge>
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

      {deciding && (
        <Decide
          {...deciding}
          onClose={() => setDeciding(null)}
          onDone={(msg) => {
            setDeciding(null);
            showToast(msg);
            refreshAdminCounts();
            load();
          }}
        />
      )}
      {toast}
    </>
  );
}

function Decide({ row, approve, onClose, onDone }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const name = displayName(row.student);

  async function submit() {
    if (!approve && !note.trim()) return setError("Write a reason. The student sees it in the email.");
    setBusy(true);
    setError("");
    const { error: err } = await supabase.rpc("review_payment_request", { p_id: row.id, p_approve: approve, p_note: note.trim() || null });
    setBusy(false);
    if (err) return setError(err.message);
    onDone(
      approve
        ? `Confirmed. ${row.kind === "certificate" ? `${name}'s certificate is unlocked` : `${name} has ${row.plan_name} now`}`
        : `Rejected. ${name} gets an email with your reason`
    );
  }

  return (
    <Dialog
      title={approve ? "Confirm this payment?" : "Reject this payment?"}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant={approve ? "primary" : "danger"} onClick={submit} disabled={busy}>
            {busy ? "Saving…" : approve ? "Confirm payment" : "Reject payment"}
          </Button>
        </>
      }
    >
      {approve ? (
        <p className="st-pay-dialog-text">
          Only confirm if <strong>{taka(row.amount, row.currency)}</strong> from <strong>{row.payer_number}</strong> with transaction ID{" "}
          <strong className="st-pay-mono">{row.transaction_id}</strong> is in your {row.method} account.{" "}
          {row.kind === "subscription"
            ? `${name} gets ${row.plan_name}. An upgrade starts right away; a renewal or a smaller plan starts when the current one ends.`
            : row.kind === "plan"
            ? `${name} moves to the ${row.plan_name} plan right away; any current plan ends.`
            : `${name}'s certificate unlocks right away.`}
        </p>
      ) : (
        <p className="st-pay-dialog-text">
          {name} keeps their current access and gets an email with your reason, so they can check the transaction ID and send it again.
        </p>
      )}
      <Field label={approve ? "Note (optional)" : "Reason"} help={approve ? "Kept in the audit log." : "For example: no payment with this ID arrived, or the amount was short."}>
        {(id) => <textarea id={id} className="adm-textarea" rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />}
      </Field>
      {error && <div className="adm-notice adm-notice-danger">{error}</div>}
    </Dialog>
  );
}
