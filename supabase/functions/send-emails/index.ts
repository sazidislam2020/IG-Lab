// Delivers queued rows from email_outbox through Resend.
//
// Called by a Database Webhook on INSERT into email_outbox (set it up in
// the dashboard, see PROJECT.md). Each call sends every queued row, so a
// row that failed earlier is retried by the next call, up to 3 attempts.
//
// Secrets: RESEND_API_KEY, EMAIL_FROM ("Ignite Lab <hello@yourdomain>"),
// SITE_URL (https://ig-lab-phi.vercel.app), EMAIL_WEBHOOK_SECRET (any long
// random string; the webhook sends it in the x-webhook-secret header).
// Deploy with --no-verify-jwt: the shared secret is the check.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const MAX_ATTEMPTS = 3;
const BATCH = 25;

type Row = { id: string; to_email: string; template: string; data: Record<string, unknown>; attempts: number };

const esc = (v: unknown) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function money(d: Record<string, unknown>) {
  const n = Number(d.amount);
  const amount = Number.isFinite(n) ? n.toLocaleString("en-US", { maximumFractionDigits: 2 }) : esc(d.amount);
  return d.currency === "BDT" || !d.currency ? `৳${amount}` : `${amount} ${esc(d.currency)}`;
}

function paymentTable(d: Record<string, unknown>) {
  const rows: [string, string][] = [
    ["For", esc(d.item)],
    ["Amount", money(d)],
    ["Paid with", esc(d.method)],
    ["From number", esc(d.payer_number)],
    ["Transaction ID", esc(d.transaction_id)],
  ];
  return `<table style="border-collapse:collapse;margin:16px 0;font-size:14px">${rows
    .map(([k, v]) => `<tr><td style="padding:4px 16px 4px 0;color:#6b7280">${k}</td><td style="padding:4px 0;font-weight:600">${v}</td></tr>`)
    .join("")}</table>`;
}

/** subject + html body (inner part) for each template */
function render(t: string, d: Record<string, unknown>, site: string): { subject: string; body: string } | null {
  const hi = `<p>Hi ${esc(d.name) || "there"},</p>`;
  const button = (href: string, label: string) =>
    `<p style="margin:24px 0"><a href="${esc(href)}" style="background:#f97316;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600">${esc(label)}</a></p>`;

  switch (t) {
    case "signup_received":
      return {
        subject: "We got your Ignite Lab sign-up",
        body: `${hi}<p>Thanks for signing up. An admin checks every new account before it can use the lab, usually within a day.</p><p>We'll email you as soon as your account is approved. Until then you can sign in, but courses stay locked.</p>`,
      };
    case "signup_approved":
      return {
        subject: "Your Ignite Lab account is approved",
        body: `${hi}<p>Your account is approved. Sign in to start your first course.</p>${button(`${site}/login`, "Sign in")}`,
      };
    case "signup_rejected":
      return {
        subject: "About your Ignite Lab sign-up",
        body: `${hi}<p>We couldn't approve your account. If you think this is a mistake, reply to this email and tell us who you are.</p>`,
      };
    case "payment_received":
      return {
        subject: "Payment received, waiting for confirmation",
        body: `${hi}<p>We got your payment details. An admin will check them against our account and confirm, usually within a day.</p>${paymentTable(d)}<p>Nothing else to do for now. We'll email you when it's confirmed.</p>`,
      };
    case "payment_approved":
      return {
        subject: "Payment confirmed",
        body: `${hi}<p>Your payment is confirmed. ${d.kind === "certificate" ? "Your certificate is unlocked." : "Your plan is active now."}</p>${paymentTable(d)}${button(
          d.kind === "certificate" ? `${site}/profile` : `${site}/my-plan`,
          d.kind === "certificate" ? "See your certificate" : "See my plan",
        )}`,
      };
    case "payment_rejected":
      return {
        subject: "We couldn't confirm your payment",
        body: `${hi}<p>We couldn't match this payment to one we received.</p>${paymentTable(d)}${
          d.note ? `<p><strong>Reason:</strong> ${esc(d.note)}</p>` : ""
        }<p>Check the transaction ID and submit it again, or reply to this email for help. No access was changed.</p>${button(
          d.kind === "certificate" ? `${site}/profile` : `${site}/pricing`,
          "Submit again",
        )}`,
      };
    case "plan_ending": {
      const days = Number(d.days_left);
      const when = days <= 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`;
      return {
        subject: d.trial ? `Your free trial ends ${when}` : `Your ${String(d.item ?? "plan")} ends ${when}`,
        body: `${hi}<p>${d.trial ? "Your free trial" : `Your <strong>${esc(d.item)}</strong>`} ends on <strong>${esc(d.ends_at)}</strong>. After that, the paid features lock again. Your projects and progress stay saved.</p><p>${
          d.trial ? "Pick a plan to keep everything open." : "Renew now and the new period starts when this one ends, so you lose no days."
        }</p>${button(d.trial ? `${site}/pricing` : `${site}/my-plan`, d.trial ? "See plans" : "Renew")}`,
      };
    }
    case "admin_new_signup":
      return {
        subject: `New sign-up: ${String(d.name ?? "")}`,
        body: `<p>${esc(d.name)} (${esc(d.email)}) signed up and is waiting for approval.</p>${button(`${site}/admin/approvals`, "Review sign-ups")}`,
      };
    case "admin_new_payment":
      return {
        subject: `Payment to confirm: ${money(d)} from ${String(d.name ?? "")}`,
        body: `<p>${esc(d.name)} (${esc(d.email)}) says they paid.</p>${paymentTable(d)}<p>Check it against your ${esc(d.method)} account before confirming.</p>${button(`${site}/admin/payments`, "Review payments")}`,
      };
    default:
      return null;
  }
}

function wrap(body: string) {
  return `<!doctype html><html><body style="margin:0;background:#f4f4f5;font-family:-apple-system,Segoe UI,Roboto,sans-serif;color:#111827"><div style="max-width:520px;margin:0 auto;padding:32px 16px"><div style="background:#fff;border-radius:12px;padding:28px;line-height:1.55;font-size:15px"><div style="font-weight:700;font-size:17px;margin-bottom:16px">Ignite Lab</div>${body}</div><p style="color:#9ca3af;font-size:12px;text-align:center;margin-top:16px">You get this email because you have an Ignite Lab account.</p></div></body></html>`;
}

const toText = (html: string) =>
  html.replace(/<\/(p|tr|div)>/g, "\n").replace(/<td[^>]*>/g, " ").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\n{3,}/g, "\n\n").trim();

Deno.serve(async (req: Request) => {
  const secret = Deno.env.get("EMAIL_WEBHOOK_SECRET");
  if (!secret || req.headers.get("x-webhook-secret") !== secret) {
    return new Response("Forbidden", { status: 403 });
  }
  const apiKey = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("EMAIL_FROM");
  if (!apiKey || !from) return new Response("RESEND_API_KEY and EMAIL_FROM must be set", { status: 500 });
  const site = (Deno.env.get("SITE_URL") || "").replace(/\/$/, "");

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

  const { data: rows, error } = await db
    .from("email_outbox")
    .select("id, to_email, template, data, attempts")
    .eq("status", "queued")
    .order("created_at")
    .limit(BATCH);
  if (error) return new Response(error.message, { status: 500 });

  let sent = 0;
  let failed = 0;
  for (const row of (rows || []) as Row[]) {
    // Claim the row so a parallel call can't send it twice.
    const { data: claimed } = await db
      .from("email_outbox")
      .update({ status: "sending", attempts: row.attempts + 1 })
      .eq("id", row.id)
      .eq("status", "queued")
      .select("id");
    if (!claimed?.length) continue;

    const msg = render(row.template, row.data || {}, site);
    if (!msg) {
      await db.from("email_outbox").update({ status: "failed", error: `Unknown template ${row.template}` }).eq("id", row.id);
      failed++;
      continue;
    }
    const html = wrap(msg.body);
    try {
      const resp = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from, to: [row.to_email], subject: msg.subject, html, text: toText(msg.body) }),
      });
      if (!resp.ok) throw new Error(`Resend ${resp.status}: ${(await resp.text()).slice(0, 300)}`);
      await db.from("email_outbox").update({ status: "sent", sent_at: new Date().toISOString(), error: null }).eq("id", row.id);
      sent++;
    } catch (e) {
      const last = row.attempts + 1 >= MAX_ATTEMPTS;
      await db
        .from("email_outbox")
        .update({ status: last ? "failed" : "queued", error: (e as Error).message })
        .eq("id", row.id);
      failed++;
    }
  }

  return new Response(JSON.stringify({ sent, failed }), { headers: { "Content-Type": "application/json" } });
});
