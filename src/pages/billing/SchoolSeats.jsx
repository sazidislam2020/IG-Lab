// For teachers (or anyone) who manage a school licence: the join code and who holds the seats.
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { supabase } from "../../lib/supabase";
import { fmtDate } from "../../lib/billing";
import { PageHeader, Panel, Button, Badge, Dialog, EmptyState, Skeleton, useToast } from "../../components/admin/ui";
import { displayName, timeAgo } from "../../components/admin/format";
import { CopyValue } from "../../components/billing/PayParts";
import "../StudentPages.css";
import "./Billing.css";

export default function SchoolSeats() {
  const { user } = useAuth();
  const [licences, setLicences] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [toast, showToast] = useToast();

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("school_licences")
      .select("id, name, seats, join_code, starts_at, ends_at, status, billing_plans(name), licence_seats(id, user_id, joined_at, profiles(full_name, email))")
      .eq("owner_id", user.id)
      .order("created_at", { ascending: false });
    if (error) showToast(error.message, "error");
    setLicences(data || []);
  }, [user.id, showToast]);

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

  return (
    <>
      <PageHeader title="School seats" description="Share the join code with your students. Each one who joins takes a seat." />
      {licences === null ? (
        <Skeleton height={200} />
      ) : licences.length === 0 ? (
        <EmptyState title="No school licence yet">
          When the super admin sets up a school licence with you as its manager, its join code and seats show here.
        </EmptyState>
      ) : (
        licences.map((l) => {
          const used = l.licence_seats?.length || 0;
          const active = l.status === "active" && new Date(l.ends_at) > new Date();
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
                <div className="adm-table-wrap">
                  <table className="adm-table">
                    <thead><tr><th>Student</th><th>Joined</th><th className="adm-cell-right">Seat</th></tr></thead>
                    <tbody>
                      {l.licence_seats.map((s) => (
                        <tr key={s.id}>
                          <td className="adm-cell-primary" data-label="Student">
                            <span className="adm-person-name">{displayName(s.profiles)}</span>
                            <span className="adm-cell-muted"> {s.profiles?.email}</span>
                          </td>
                          <td data-label="Joined">{timeAgo(s.joined_at)}</td>
                          <td className="adm-cell-right" data-label="Seat">
                            <Button variant="ghost" onClick={() => setRemoving({ licence: l, seat: s })}>Free this seat</Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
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
      {toast}
    </>
  );
}
