// Sends Supabase Auth's emails (confirm sign-up, reset password, sign-in
// link, invite, email change, security code and notices) with the texts
// super admins edit in Admin → Emails.
//
// Supabase calls this as the "Send Email" Auth Hook (Authentication → Hooks).
// While the hook is on, Supabase doesn't send these emails itself.
//
// Secrets: SEND_EMAIL_HOOK_SECRET (the "v1,whsec_..." value the dashboard
// shows for the hook), SITE_URL, and the same email secrets as send-emails.
// Deploy with --no-verify-jwt: the hook signature is the check.
//
// If this function fails, the person sees an error and gets no email, so it
// sends directly (no queue) and answers Supabase with the reason.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import { Webhook } from "https://esm.sh/standardwebhooks@1.0.0";
import { makeMailer } from "../_shared/mailer.ts";
import { authTemplateKey, renderEmail } from "../_shared/emailTemplates.js";

type EmailData = {
  token?: string;
  token_hash?: string;
  redirect_to?: string;
  email_action_type: string;
  site_url?: string;
  token_new?: string;
  token_hash_new?: string;
};
type HookUser = { email?: string; new_email?: string; user_metadata?: Record<string, unknown> };

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const fail = (message: string, status = 500) => json({ error: { http_code: status, message } }, status);

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return new Response("not allowed", { status: 400 });

  const payload = await req.text();
  const secret = (Deno.env.get("SEND_EMAIL_HOOK_SECRET") || "").replace("v1,whsec_", "");
  if (!secret) return fail("SEND_EMAIL_HOOK_SECRET is not set");

  let user: HookUser;
  let email_data: EmailData;
  try {
    ({ user, email_data } = new Webhook(secret).verify(payload, Object.fromEntries(req.headers)) as {
      user: HookUser;
      email_data: EmailData;
    });
  } catch {
    return fail("Invalid signature", 401);
  }

  const mailer = makeMailer();
  if ("error" in mailer) return fail(mailer.error);

  const site = (Deno.env.get("SITE_URL") || email_data.site_url || "").replace(/\/$/, "");
  const supabaseUrl = (Deno.env.get("SUPABASE_URL") || "").replace(/\/$/, "");
  const action = email_data.email_action_type;
  const key = authTemplateKey(action);
  const meta = user.user_metadata || {};
  const name = String(meta.full_name || meta.name || "");

  const verifyUrl = (tokenHash?: string) =>
    tokenHash
      ? `${supabaseUrl}/auth/v1/verify?${new URLSearchParams({
          token: tokenHash,
          type: action,
          redirect_to: email_data.redirect_to || site,
        })}`
      : "";

  // Who gets what. For a secure email change Supabase sends two links, and
  // the field names are the wrong way round on purpose (their docs say so):
  // the current address gets token + token_hash_new, the new address gets
  // token_new + token_hash.
  const sends: { to: string; code?: string; hash?: string }[] = [];
  if (action === "email_change") {
    if (user.email && email_data.token_hash_new) {
      sends.push({ to: user.email, code: email_data.token, hash: email_data.token_hash_new });
    }
    if (user.new_email) {
      sends.push({
        to: user.new_email,
        code: email_data.token_new || email_data.token,
        hash: email_data.token_hash,
      });
    }
  } else if (user.email) {
    sends.push({ to: user.email, code: email_data.token, hash: email_data.token_hash });
  }
  if (!sends.length) return fail("No email address to send to", 400);

  const db = createClient(supabaseUrl, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  // The admin's edited version, if any. If reading it fails, use the default:
  // these emails must go out.
  const { data: override } = await db
    .from("email_templates")
    .select("key, subject, body, footer, enabled")
    .eq("key", key)
    .maybeSingle();

  for (const s of sends) {
    const msg = renderEmail(
      key,
      {
        name,
        email: user.email,
        new_email: user.new_email,
        code: s.code,
        action,
        action_url: verifyUrl(s.hash) || `${site}/login`,
      },
      site,
      override,
    );
    if (!msg) return fail(`No template for ${action}`);
    try {
      await mailer.deliver(s.to, msg.subject, msg.html, msg.text);
    } catch (e) {
      console.error("auth-email send failed", action, (e as Error).message);
      await log(db, s.to, key, name, "failed", (e as Error).message);
      return fail("Could not send the email. Try again in a minute.");
    }
    await log(db, s.to, key, name, "sent", null);
  }
  return json({});
});

// A line in email_outbox so Admin → Emails shows it under "Recently sent".
// Only the name and address are kept, never the link or code.
async function log(db: ReturnType<typeof createClient>, to: string, key: string, name: string, status: string, error: string | null) {
  try {
    await db.from("email_outbox").insert({
      to_email: to,
      template: key,
      data: { name, email: to },
      status,
      attempts: 1,
      error,
      sent_at: status === "sent" ? new Date().toISOString() : null,
    });
  } catch {
    // Logging must never stop the email.
  }
}
