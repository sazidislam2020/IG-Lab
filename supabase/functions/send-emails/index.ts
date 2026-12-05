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

/** Two-column key/value table; values must already be escaped. */
function infoTable(rows: [string, string][]) {
  return `<table style="border-collapse:collapse;margin:16px 0;font-size:14px">${rows
    .filter(([, v]) => v !== "")
    .map(([k, v]) => `<tr><td style="padding:4px 16px 4px 0;color:#6b7280;vertical-align:top">${esc(k)}</td><td style="padding:4px 0;font-weight:600">${v}</td></tr>`)
    .join("")}</table>`;
}

const ACCOUNT_TYPES: Record<string, string> = { student: "Student", parent: "Parent", teacher: "Teacher", school: "School" };
const REQUEST_KINDS: Record<string, string> = { demo: "Demo", pilot: "Free 30-day pilot", quote: "Price quote", question: "Question" };
const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);

function gradeLabel(g: unknown) {
  const s = String(g ?? "");
  const m = /^class_(\d+)$/.exec(s);
  if (m) return `Class ${m[1]}`;
  const named: Record<string, string> = { university: "University", job_seeker: "Job seeker", other: "" };
  return named[s] ?? s;
}

function shortDate(v: unknown) {
  if (!v) return "";
  const d = new Date(String(v));
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
}

/** Weekly parent summary from student_progress() (migration 0030). */
function parentReport(d: Record<string, unknown>, site: string, button: (href: string, label: string) => string) {
  const name = String(d.name ?? "Your child");
  const first = name.trim().split(/\s+/)[0] || name;
  const passed7 = num(d.passed_7d);
  const tries7 = num(d.tries_7d);
  const runs7 = num(d.code_runs_7d);
  const classes30 = num(d.classes_30d);
  const lastActive = d.last_active ? new Date(String(d.last_active)) : null;
  const daysIdle = lastActive && !Number.isNaN(lastActive.getTime()) ? Math.floor((Date.now() - lastActive.getTime()) / 86400000) : null;
  const inactive = tries7 === 0 && runs7 === 0;

  const summary = inactive
    ? `${esc(first)} didn't practise on Ignite Lab this week.`
    : `This week ${esc(first)} passed <strong>${passed7}</strong> task${passed7 === 1 ? "" : "s"}, made ${tries7} attempt${tries7 === 1 ? "" : "s"} and ran code ${runs7} time${runs7 === 1 ? "" : "s"}.`;
  const summaryBn = inactive
    ? `এই সপ্তাহে ${esc(first)} Ignite Lab-এ অনুশীলন করেনি।`
    : `এই সপ্তাহে ${esc(first)} ${passed7}টি টাস্ক পাস করেছে এবং ${runs7} বার কোড রান করেছে।`;

  const table = infoTable([
    ["Class", esc(gradeLabel(d.grade))],
    ["Tasks passed this week", String(passed7)],
    ["Attempts this week", String(tries7)],
    ["Code runs this week", String(runs7)],
    ["Live classes (30 days)", String(classes30)],
    ["Tasks passed in total", String(num(d.tasks_passed))],
    ["Points", String(num(d.points))],
    ["Last active", lastActive ? esc(shortDate(d.last_active)) : "Not yet"],
    ["Plan", esc(d.plan ?? "Free")],
  ]);

  const courses = Array.isArray(d.courses) ? (d.courses as Record<string, unknown>[]) : [];
  const courseList = courses.length
    ? `<p style="margin:16px 0 4px;font-weight:600">Courses</p><ul style="margin:0;padding-left:20px">${courses
        .slice(0, 10)
        .map((c) => `<li>${esc(c?.title)}: ${num(c?.passed)} task${num(c?.passed) === 1 ? "" : "s"} passed</li>`)
        .join("")}</ul>`
    : "";

  const tips = inactive
    ? `<p style="margin:16px 0 4px;font-weight:600">A few ideas</p><ul style="margin:0;padding-left:20px"><li>Agree on two short sessions a week, 20 to 30 minutes each.</li><li>Ask ${esc(first)} to show you the robot arm or a program they made.</li><li>Start with one small task; points and badges help keep going.</li></ul>${
        daysIdle !== null && daysIdle > 14 ? `<p>The last activity was ${daysIdle} days ago.</p>` : ""
      }`
    : passed7 > 0
    ? `<p>Well done to ${esc(first)}. A word of praise from you goes a long way.</p>`
    : `<p>${esc(first)} is trying. If a task is hard, the hints and the teacher's review can help.</p>`;

  return {
    subject: inactive ? `${first}'s week on Ignite Lab: time to get going` : `${first}'s week on Ignite Lab`,
    body: `<p>Hello,</p><p>Here is ${esc(first)}'s weekly summary from Ignite Lab.</p><p>${summary}</p><p style="color:#6b7280;font-size:14px" lang="bn">${summaryBn}</p>${table}${courseList}${tips}${button(
      `${site}/parent`,
      "See full progress",
    )}<p style="color:#6b7280;font-size:13px">You get this because ${esc(first)} added your email for weekly reports, or you follow ${esc(
      first,
    )} on Ignite Lab. To stop these emails, ${esc(first)} can turn them off on their Profile page.</p>`,
    footer: "Weekly progress report from Ignite Lab.",
  };
}

/** subject + html body (inner part) for each template */
function render(t: string, d: Record<string, unknown>, site: string): { subject: string; body: string; footer?: string } | null {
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
    case "welcome":
      return {
        subject: "Welcome to Ignite Lab",
        body: `${hi}<p>You're in. Your account is ready to use now.</p><p>Start your free 7-day trial to open every lab: no payment details needed. A good first step is the Robot Lab: move a real robot arm model and write your first program for it.</p>${button(
          `${site}/dashboard`,
          "Open Ignite Lab",
        )}<p>Questions? Reply to this email.</p><p style="color:#6b7280;font-size:14px" lang="bn">আপনার অ্যাকাউন্ট তৈরি হয়েছে। ৭ দিনের ফ্রি ট্রায়াল শুরু করুন আর Robot Lab দিয়ে শুরু করে দেখুন।</p>`,
      };
    case "admin_new_signup":
      return {
        subject: `New sign-up: ${String(d.name ?? "")}${d.account_type && d.account_type !== "student" ? ` (${ACCOUNT_TYPES[String(d.account_type)] ?? String(d.account_type)})` : ""}`,
        body: `<p>${esc(d.name)} signed up.</p>${infoTable([
          ["Email", esc(d.email)],
          ["Account type", esc(ACCOUNT_TYPES[String(d.account_type ?? "")] ?? d.account_type ?? "")],
          ["Phone", esc(d.phone)],
          ["School", esc(d.school)],
        ])}${button(`${site}/admin`, "Open the admin panel")}`,
      };
    case "admin_school_request":
      return {
        subject: `School request: ${REQUEST_KINDS[String(d.kind ?? "")] ?? "Demo"} from ${String(d.school || d.name || "")}`,
        body: `<p>A new request came in from the For schools form. Reply within one working day.</p>${infoTable([
          ["Wants", esc(REQUEST_KINDS[String(d.kind ?? "")] ?? d.kind ?? "")],
          ["Name", esc(d.name)],
          ["School", esc(d.school)],
          ["Phone", esc(d.phone)],
          ["Email", esc(d.email)],
          ["Students", esc(d.students)],
        ])}${d.message ? `<p style="white-space:pre-wrap;background:#f4f4f5;padding:12px;border-radius:8px">${esc(d.message)}</p>` : ""}${button(
          `${site}/admin/schools`,
          "Open school requests",
        )}`,
      };
    case "parent_report":
      return parentReport(d, site, button);
    case "admin_new_payment":
      return {
        subject: `Payment to confirm: ${money(d)} from ${String(d.name ?? "")}`,
        body: `<p>${esc(d.name)} (${esc(d.email)}) says they paid.</p>${paymentTable(d)}<p>Check it against your ${esc(d.method)} account before confirming.</p>${button(`${site}/admin/payments`, "Review payments")}`,
      };
    default:
      return null;
  }
}

function wrap(body: string, footer = "You get this email because you have an Ignite Lab account.") {
  return `<!doctype html><html><body style="margin:0;background:#f4f4f5;font-family:-apple-system,Segoe UI,Roboto,'Hind Siliguri',sans-serif;color:#111827"><div style="max-width:520px;margin:0 auto;padding:32px 16px"><div style="background:#fff;border-radius:12px;padding:28px;line-height:1.55;font-size:15px"><div style="font-weight:700;font-size:17px;margin-bottom:16px">Ignite Lab</div>${body}</div><p style="color:#9ca3af;font-size:12px;text-align:center;margin-top:16px">${esc(footer)}</p></div></body></html>`;
}

const toText = (html: string) =>
  html.replace(/<\/(p|tr|div|li)>/g, "\n").replace(/<li[^>]*>/g, "- ").replace(/<td[^>]*>/g, " ").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\n{3,}/g, "\n\n").trim();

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
    const html = wrap(msg.body, msg.footer);
    try {
      await deliver(row.to_email, msg.subject, html, toText(msg.body));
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
