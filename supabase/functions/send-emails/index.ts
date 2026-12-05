// Delivers queued rows from email_outbox through Gmail (SMTP) or Resend.
//
// Called by a Database Webhook on INSERT into email_outbox (set it up in
// the dashboard, see PROJECT.md). Each call sends every queued row, so a
// row that failed earlier is retried by the next call, up to 3 attempts.
//
// Which sender:
//   Gmail (no domain needed, about 500 emails a day): set SMTP_USER (the
//   Gmail address) and SMTP_PASS (a Google App password). Optional:
//   SMTP_HOST (default smtp.gmail.com), SMTP_PORT (default 465; Supabase
//   blocks 587 and 25), EMAIL_FROM_NAME (default "Ignite Lab").
//   Brevo (no domain needed, 300 a day): SMTP_HOST=smtp-relay.brevo.com,
//   SMTP_PORT=465, SMTP_USER=<Brevo SMTP login>, SMTP_PASS=<Brevo SMTP key>,
//   SMTP_FROM="Ignite Lab <verified sender address>".
//   Resend (needs a verified domain): RESEND_API_KEY and EMAIL_FROM
//   ("Ignite Lab <hello@yourdomain>"). Used when SMTP_USER/SMTP_PASS are
//   not set, or when EMAIL_PROVIDER=resend.
// Also: SITE_URL (https://ig-lab-phi.vercel.app), EMAIL_WEBHOOK_SECRET (any
// long random string; the webhook sends it in the x-webhook-secret header).
// Deploy with --no-verify-jwt: the shared secret is the check.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import nodemailer from "npm:nodemailer@6.9.16";
// Default texts and rendering, shared with the Admin → Emails editor.
import { renderEmail } from "../_shared/emailTemplates.js";

const MAX_ATTEMPTS = 3;
const BATCH = 25;

type Row = { id: string; to_email: string; template: string; data: Record<string, unknown>; attempts: number };
type Override = { key: string; subject: string | null; body: string | null; footer: string | null; enabled: boolean };

Deno.serve(async (req: Request) => {
  const secret = Deno.env.get("EMAIL_WEBHOOK_SECRET");
  if (!secret || req.headers.get("x-webhook-secret") !== secret) {
    return new Response("Forbidden", { status: 403 });
  }
  const smtpUser = Deno.env.get("SMTP_USER");
  const smtpPass = (Deno.env.get("SMTP_PASS") || "").replace(/\s+/g, "");
  const useSmtp = !!(smtpUser && smtpPass) && Deno.env.get("EMAIL_PROVIDER") !== "resend";
  const apiKey = Deno.env.get("RESEND_API_KEY");
  let from = Deno.env.get("EMAIL_FROM");
  let deliver: (to: string, subject: string, html: string, text: string) => Promise<void>;
  if (useSmtp) {
    // SMTP_FROM for services whose login isn't an address (Brevo); Gmail only
    // sends from the signed-in address, so by default the sender is built from it.
    from = Deno.env.get("SMTP_FROM") || `${Deno.env.get("EMAIL_FROM_NAME") || "Ignite Lab"} <${smtpUser}>`;
    const port = Number(Deno.env.get("SMTP_PORT") || 465);
    const transport = nodemailer.createTransport({
      host: Deno.env.get("SMTP_HOST") || "smtp.gmail.com",
      port,
      secure: port === 465,
      auth: { user: smtpUser, pass: smtpPass },
    });
    deliver = async (to, subject, html, text) => {
      await transport.sendMail({ from, to, subject, html, text });
    };
  } else {
    if (!apiKey || !from) {
      return new Response("Set SMTP_USER and SMTP_PASS (Gmail), or RESEND_API_KEY and EMAIL_FROM", { status: 500 });
    }
    deliver = async (to, subject, html, text) => {
      const resp = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from, to: [to], subject, html, text }),
      });
      if (!resp.ok) throw new Error(`Resend ${resp.status}: ${(await resp.text()).slice(0, 300)}`);
    };
  }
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

  // Templates edited in Admin → Emails (migration 0031). If the table isn't
  // there yet, the defaults in _shared/emailTemplates.js are used.
  const overrides = new Map<string, Override>();
  if (rows?.length) {
    const { data: tpl } = await db.from("email_templates").select("key, subject, body, footer, enabled");
    for (const t of (tpl || []) as Override[]) overrides.set(t.key, t);
  }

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

    const data = row.data || {};
    const override = overrides.get(row.template) || null;
    if (override && !override.enabled && !data._test) {
      await db.from("email_outbox").update({ status: "skipped", error: "Switched off in Admin → Emails" }).eq("id", row.id);
      continue;
    }
    const msg = renderEmail(row.template, data, site, override);
    if (!msg) {
      await db.from("email_outbox").update({ status: "failed", error: `Unknown template ${row.template}` }).eq("id", row.id);
      failed++;
      continue;
    }
    try {
      await deliver(row.to_email, msg.subject, msg.html, msg.text);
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
