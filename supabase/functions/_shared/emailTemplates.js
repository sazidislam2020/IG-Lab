// Email templates shared by the send-emails function (Deno) and the
// Admin → Emails editor (browser). Plain JavaScript so both can import it.
//
// Every email type has a default subject and body written with {{fill-ins}}.
// A super admin can replace them in Admin → Emails; the edited version is a
// row in the email_templates table (migration 0031). Rendering is the same
// everywhere: buildVars() turns the data queued with the email into fill-in
// values, fill() puts them into the subject and body, wrap() adds the frame.
//
// Fill-ins come in two kinds:
//   text   {{name}}: escaped, safe anywhere (also inside href="...")
//   block  {{payment_table}}: ready-made HTML (tables, lists), body only

export const DEFAULT_FOOTER = "You get this email because you have an Ignite Lab account.";

export const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function money(d) {
  const n = Number(d.amount);
  const amount = Number.isFinite(n) ? n.toLocaleString("en-US", { maximumFractionDigits: 2 }) : String(d.amount ?? "");
  return d.currency === "BDT" || !d.currency ? `৳${amount}` : `${amount} ${d.currency}`;
}

/** Two-column table; values are plain text and get escaped here. */
export function infoTable(rows) {
  const shown = rows.filter(([, v]) => v !== "" && v !== null && v !== undefined);
  if (!shown.length) return "";
  return `<table style="border-collapse:collapse;margin:16px 0;font-size:14px">${shown
    .map(
      ([k, v]) =>
        `<tr><td style="padding:4px 16px 4px 0;color:#6b7280;vertical-align:top">${esc(k)}</td><td style="padding:4px 0;font-weight:600">${esc(v)}</td></tr>`,
    )
    .join("")}</table>`;
}

export const BUTTON_STYLE =
  "display:inline-block;background:#f97316;color:#ffffff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600";

/** A button as it's written inside a template (href may hold {{fill-ins}}). */
export const buttonHtml = (href, label) => `<p style="margin:24px 0"><a href="${href}" style="${BUTTON_STYLE}">${label}</a></p>`;

const MUTED = 'style="color:#6b7280;font-size:14px"';

const ACCOUNT_TYPES = { student: "Student", parent: "Parent", teacher: "Teacher", school: "School" };
const REQUEST_KINDS = { demo: "Demo", pilot: "Free 30-day pilot", quote: "Price quote", question: "Question" };

function gradeLabel(g) {
  const s = String(g ?? "");
  const m = /^class_(\d+)$/.exec(s);
  if (m) return `Class ${m[1]}`;
  return { university: "University", job_seeker: "Job seeker", other: "" }[s] ?? s;
}

function shortDate(v) {
  if (!v) return "";
  const d = new Date(String(v));
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
}

const firstName = (name) => {
  const s = String(name ?? "").trim();
  return s.split(/\s+/)[0] || s;
};

function paymentTable(d) {
  return infoTable([
    ["For", d.item],
    ["Amount", money(d)],
    ["Paid with", d.method],
    ["From number", d.payer_number],
    ["Transaction ID", d.transaction_id],
  ]);
}

// Fill-ins every email has.
const COMMON_VARS = [
  { key: "name", label: "Their name (or \"there\")" },
  { key: "first_name", label: "First name" },
  { key: "email", label: "Their email" },
  { key: "site_url", label: "Website address, for links" },
];
const PAYMENT_VARS = [
  { key: "item", label: "What they paid for" },
  { key: "amount", label: "Amount, like ৳500" },
  { key: "method", label: "Payment method (bKash...)" },
  { key: "payer_number", label: "Number they paid from" },
  { key: "transaction_id", label: "Transaction ID" },
  { key: "payment_table", label: "Table with all payment details", block: true },
];
const SAMPLE_PAYMENT = {
  name: "Rahim Uddin",
  email: "rahim@example.com",
  item: "Pro plan",
  kind: "plan",
  amount: 500,
  currency: "BDT",
  method: "bKash",
  payer_number: "01712345678",
  transaction_id: "8N7A6B5C4D",
};

const AUTH_GROUP = "Sign-in and account";
const AUTH_FOOTER = "You get this email because someone used this address on Ignite Lab.";
const AUTH_VARS = [
  ...COMMON_VARS,
  { key: "action_url", label: "The link to click (confirm, reset...)" },
  { key: "code", label: "6-digit code (works instead of the link)" },
];

// Security notices Supabase can send; one editable email covers them all.
const AUTH_NOTICES = {
  password_changed_notification: "Your Ignite Lab password was changed.",
  email_changed_notification: "The email address of your Ignite Lab account was changed.",
  phone_changed_notification: "The phone number of your Ignite Lab account was changed.",
  identity_linked_notification: "A new sign-in method was added to your Ignite Lab account.",
  identity_unlinked_notification: "A sign-in method was removed from your Ignite Lab account.",
  mfa_factor_enrolled_notification: "Two-step verification was turned on for your Ignite Lab account.",
  mfa_factor_unenrolled_notification: "Two-step verification was turned off for your Ignite Lab account.",
};

/** Which template a Supabase Auth email_action_type uses. */
export function authTemplateKey(action) {
  if (action === "signup") return "auth_signup";
  if (action === "recovery") return "auth_recovery";
  if (action === "magiclink" || action === "email") return "auth_magiclink";
  if (action === "invite") return "auth_invite";
  if (action === "email_change") return "auth_email_change";
  if (action === "reauthentication") return "auth_reauthentication";
  return "auth_notice";
}

/**
 * Catalogue of email types. `group` sorts them in the editor; `when` says
 * what sends it. subject/body/footer are the defaults.
 */
export const TEMPLATES = [
  {
    key: "welcome",
    group: "Students and parents",
    name: "Welcome",
    when: "Right after someone creates an account.",
    vars: COMMON_VARS,
    sample: { name: "Rahim Uddin", email: "rahim@example.com" },
    subject: "Welcome to Ignite Lab",
    body:
      `<p>Hi {{name}},</p><p>You're in. Your account is ready to use now.</p>` +
      `<p>Start your free 7-day trial to open every lab: no payment details needed. A good first step is the Robot Lab: move a real robot arm model and write your first program for it.</p>` +
      buttonHtml("{{site_url}}/dashboard", "Open Ignite Lab") +
      `<p>Questions? Reply to this email.</p><p ${MUTED} lang="bn">আপনার অ্যাকাউন্ট তৈরি হয়েছে। ৭ দিনের ফ্রি ট্রায়াল শুরু করুন আর Robot Lab দিয়ে শুরু করে দেখুন।</p>`,
  },
  {
    key: "payment_received",
    group: "Students and parents",
    name: "Payment received",
    when: "When someone submits a payment (bKash and others) for an admin to check.",
    vars: [...COMMON_VARS, ...PAYMENT_VARS],
    sample: SAMPLE_PAYMENT,
    subject: "Payment received, waiting for confirmation",
    body:
      `<p>Hi {{name}},</p><p>We got your payment details. An admin will check them against our account and confirm, usually within a day.</p>{{payment_table}}` +
      `<p>Nothing else to do for now. We'll email you when it's confirmed.</p>`,
  },
  {
    key: "payment_approved",
    group: "Students and parents",
    name: "Payment confirmed",
    when: "When an admin confirms a payment.",
    vars: [
      ...COMMON_VARS,
      ...PAYMENT_VARS,
      { key: "unlocked_line", label: "\"Your plan is active now.\" or \"Your certificate is unlocked.\"" },
      { key: "next_url", label: "Link to their plan or certificate" },
      { key: "next_label", label: "\"See my plan\" or \"See your certificate\"" },
    ],
    sample: SAMPLE_PAYMENT,
    subject: "Payment confirmed",
    body:
      `<p>Hi {{name}},</p><p>Your payment is confirmed. {{unlocked_line}}</p>{{payment_table}}` + buttonHtml("{{next_url}}", "{{next_label}}"),
  },
  {
    key: "payment_rejected",
    group: "Students and parents",
    name: "Payment not confirmed",
    when: "When an admin rejects a payment.",
    vars: [
      ...COMMON_VARS,
      ...PAYMENT_VARS,
      { key: "reason", label: "The admin's reason (may be empty)" },
      { key: "reason_line", label: "\"Reason: ...\" line, only if there is one", block: true },
      { key: "next_url", label: "Link to pay again" },
    ],
    sample: { ...SAMPLE_PAYMENT, note: "The transaction ID doesn't match any payment we received." },
    subject: "We couldn't confirm your payment",
    body:
      `<p>Hi {{name}},</p><p>We couldn't match this payment to one we received.</p>{{payment_table}}{{reason_line}}` +
      `<p>Check the transaction ID and submit it again, or reply to this email for help. No access was changed.</p>` +
      buttonHtml("{{next_url}}", "Submit again"),
  },
  {
    key: "plan_ending",
    group: "Students and parents",
    name: "Plan or trial ending",
    when: "7 days and 1 day before a plan or free trial ends (daily job).",
    vars: [
      ...COMMON_VARS,
      { key: "what", label: "\"Your free trial\" or \"Your Pro plan\"" },
      { key: "item", label: "Plan name" },
      { key: "when", label: "\"in 7 days\", \"tomorrow\" or \"today\"" },
      { key: "ends_at", label: "End date, like 12 Dec 2026" },
      { key: "days_left", label: "Days left (number)" },
      { key: "action_line", label: "\"Pick a plan...\" or \"Renew now...\" sentence" },
      { key: "next_url", label: "Link to plans or renew" },
      { key: "next_label", label: "\"See plans\" or \"Renew\"" },
    ],
    sample: { name: "Rahim Uddin", email: "rahim@example.com", item: "Pro plan", ends_at: "12 Dec 2026", days_left: 7, trial: false },
    subject: "{{what}} ends {{when}}",
    body:
      `<p>Hi {{name}},</p><p>{{what}} ends on <strong>{{ends_at}}</strong>. After that, the paid features lock again. Your projects and progress stay saved.</p>` +
      `<p>{{action_line}}</p>` +
      buttonHtml("{{next_url}}", "{{next_label}}"),
  },
  {
    key: "parent_report",
    group: "Students and parents",
    name: "Weekly parent report",
    when: "Every Friday 10:00 (Dhaka) to parents who follow a child or were added for reports.",
    vars: [
      { key: "child_name", label: "Child's first name" },
      { key: "nudge", label: "\": time to get going\" when the child didn't practise, else empty" },
      { key: "summary", label: "One-line summary of the week (English)", block: true },
      { key: "summary_bn", label: "One-line summary of the week (Bangla)", block: true },
      { key: "progress_table", label: "Table: tasks, attempts, code runs, points...", block: true },
      { key: "courses_list", label: "List of courses with tasks passed", block: true },
      { key: "tips", label: "Praise or tips, depending on the week", block: true },
      { key: "site_url", label: "Website address, for links" },
    ],
    sample: {
      name: "Nusrat Jahan",
      grade: "class_7",
      passed_7d: 4,
      tries_7d: 9,
      code_runs_7d: 23,
      classes_30d: 2,
      tasks_passed: 31,
      points: 420,
      last_active: new Date().toISOString(),
      plan: "Pro",
      courses: [
        { title: "Robotics basics", passed: 12 },
        { title: "Python for beginners", passed: 19 },
      ],
    },
    subject: "{{child_name}}'s week on Ignite Lab{{nudge}}",
    body:
      `<p>Hello,</p><p>Here is {{child_name}}'s weekly summary from Ignite Lab.</p><p>{{summary}}</p><p ${MUTED} lang="bn">{{summary_bn}}</p>` +
      `{{progress_table}}{{courses_list}}{{tips}}` +
      buttonHtml("{{site_url}}/parent", "See full progress") +
      `<p style="color:#6b7280;font-size:13px">You get this because {{child_name}} added your email for weekly reports, or you follow {{child_name}} on Ignite Lab. To stop these emails, {{child_name}} can turn them off on their Profile page.</p>`,
    footer: "Weekly progress report from Ignite Lab.",
  },
  {
    key: "admin_new_signup",
    group: "To admins",
    name: "New sign-up (to admins)",
    when: "To every admin when someone creates an account.",
    vars: [
      { key: "name", label: "New user's name" },
      { key: "email", label: "New user's email" },
      { key: "account_type", label: "Student, Parent, Teacher or School" },
      { key: "type_suffix", label: "\" (Teacher)\" etc., empty for students" },
      { key: "phone", label: "Phone" },
      { key: "school", label: "School" },
      { key: "details_table", label: "Table with email, type, phone, school", block: true },
      { key: "site_url", label: "Website address, for links" },
    ],
    sample: { name: "Farhana Akter", email: "farhana@example.com", account_type: "teacher", phone: "01812345678", school: "Dhaka Model School" },
    subject: "New sign-up: {{name}}{{type_suffix}}",
    body: `<p>{{name}} signed up.</p>{{details_table}}` + buttonHtml("{{site_url}}/admin", "Open the admin panel"),
  },
  {
    key: "admin_new_payment",
    group: "To admins",
    name: "Payment to check (to admins)",
    when: "To every admin when someone submits a payment.",
    vars: [...COMMON_VARS, ...PAYMENT_VARS],
    sample: SAMPLE_PAYMENT,
    subject: "Payment to confirm: {{amount}} from {{name}}",
    body:
      `<p>{{name}} ({{email}}) says they paid.</p>{{payment_table}}<p>Check it against your {{method}} account before confirming.</p>` +
      buttonHtml("{{site_url}}/admin/payments", "Review payments"),
  },
  {
    key: "admin_school_request",
    group: "To admins",
    name: "School request (to admins)",
    when: "To every admin when the For schools form is sent.",
    vars: [
      { key: "wants", label: "Demo, Free 30-day pilot, Price quote or Question" },
      { key: "name", label: "Contact name" },
      { key: "school", label: "School" },
      { key: "phone", label: "Phone" },
      { key: "email", label: "Email" },
      { key: "students", label: "Number of students" },
      { key: "from", label: "School name, or contact name if none" },
      { key: "details_table", label: "Table with all the details", block: true },
      { key: "message_box", label: "Their message in a grey box, if any", block: true },
      { key: "site_url", label: "Website address, for links" },
    ],
    sample: {
      kind: "pilot",
      name: "Kamal Hossain",
      school: "Chittagong Grammar School",
      phone: "01912345678",
      email: "kamal@example.com",
      students: "120",
      message: "We'd like to try it with class 7 and 8 next month.",
    },
    subject: "School request: {{wants}} from {{from}}",
    body:
      `<p>A new request came in from the For schools form. Reply within one working day.</p>{{details_table}}{{message_box}}` +
      buttonHtml("{{site_url}}/admin/schools", "Open school requests"),
  },
  // Sign-in emails. Supabase Auth hands them to the auth-email function
  // (Send Email Hook) instead of sending its own. They can't be switched off:
  // without them nobody could confirm an account or reset a password.
  {
    key: "auth_signup",
    group: AUTH_GROUP,
    name: "Confirm email (sign-up)",
    when: "Right after someone signs up with email and password. They must click the link before they can sign in.",
    alwaysOn: true,
    vars: AUTH_VARS,
    sample: { name: "Rahim Uddin", email: "rahim@example.com", code: "123456" },
    subject: "Confirm your email for Ignite Lab",
    body:
      `<p>Hi {{name}},</p><p>Thanks for signing up to Ignite Lab. Click the button to confirm your email and open your account.</p>` +
      buttonHtml("{{action_url}}", "Confirm my email") +
      `<p ${MUTED}>If you didn't sign up, you can ignore this email.</p>` +
      `<p ${MUTED} lang="bn">আপনার ইমেইল নিশ্চিত করতে উপরের বোতামে ক্লিক করুন।</p>`,
    footer: AUTH_FOOTER,
  },
  {
    key: "auth_recovery",
    group: AUTH_GROUP,
    name: "Reset password",
    when: "When someone clicks \"Forgot password\".",
    alwaysOn: true,
    vars: AUTH_VARS,
    sample: { name: "Rahim Uddin", email: "rahim@example.com", code: "123456" },
    subject: "Reset your Ignite Lab password",
    body:
      `<p>Hi {{name}},</p><p>We got a request to reset the password for {{email}}. Click the button to choose a new one.</p>` +
      buttonHtml("{{action_url}}", "Choose a new password") +
      `<p ${MUTED}>If you didn't ask for this, ignore this email. Your password stays the same.</p>` +
      `<p ${MUTED} lang="bn">নতুন পাসওয়ার্ড দিতে উপরের বোতামে ক্লিক করুন।</p>`,
    footer: AUTH_FOOTER,
  },
  {
    key: "auth_magiclink",
    group: AUTH_GROUP,
    name: "Sign-in link",
    when: "When someone asks for a sign-in link by email instead of a password.",
    alwaysOn: true,
    vars: AUTH_VARS,
    sample: { name: "Rahim Uddin", email: "rahim@example.com", code: "123456" },
    subject: "Your Ignite Lab sign-in link",
    body:
      `<p>Hi {{name}},</p><p>Click the button to sign in to Ignite Lab.</p>` +
      buttonHtml("{{action_url}}", "Sign in") +
      `<p>Or enter this code: <strong style="font-size:18px;letter-spacing:2px">{{code}}</strong></p>` +
      `<p ${MUTED}>If you didn't ask for this, you can ignore this email.</p>`,
    footer: AUTH_FOOTER,
  },
  {
    key: "auth_invite",
    group: AUTH_GROUP,
    name: "Invitation",
    when: "When an admin invites someone from the Supabase dashboard.",
    alwaysOn: true,
    vars: AUTH_VARS,
    sample: { name: "", email: "rahim@example.com", code: "123456" },
    subject: "You're invited to Ignite Lab",
    body:
      `<p>Hi {{name}},</p><p>You've been invited to join Ignite Lab. Click the button to accept and set up your account.</p>` +
      buttonHtml("{{action_url}}", "Accept the invitation"),
    footer: AUTH_FOOTER,
  },
  {
    key: "auth_email_change",
    group: AUTH_GROUP,
    name: "Confirm new email address",
    when: "When someone changes their email. Goes to the new address (and a copy to the old one when both must confirm).",
    alwaysOn: true,
    vars: [...AUTH_VARS, { key: "new_email", label: "The new email address" }],
    sample: { name: "Rahim Uddin", email: "rahim@example.com", new_email: "rahim.new@example.com", code: "123456" },
    subject: "Confirm your new email for Ignite Lab",
    body:
      `<p>Hi {{name}},</p><p>Click the button to confirm the change of your Ignite Lab email to <strong>{{new_email}}</strong>.</p>` +
      buttonHtml("{{action_url}}", "Confirm the change") +
      `<p ${MUTED}>If you didn't ask for this, don't click the button and reply to this email.</p>`,
    footer: AUTH_FOOTER,
  },
  {
    key: "auth_reauthentication",
    group: AUTH_GROUP,
    name: "Security code",
    when: "When someone has to confirm it's them before a sensitive change, such as a new password.",
    alwaysOn: true,
    vars: AUTH_VARS,
    sample: { name: "Rahim Uddin", email: "rahim@example.com", code: "123456" },
    subject: "{{code}} is your Ignite Lab code",
    body:
      `<p>Hi {{name}},</p><p>Your code is:</p><p style="font-size:26px;font-weight:700;letter-spacing:4px;margin:16px 0">{{code}}</p>` +
      `<p ${MUTED}>If you didn't ask for this, someone may know your password. Change it now.</p>`,
    footer: AUTH_FOOTER,
  },
  {
    key: "auth_notice",
    group: AUTH_GROUP,
    name: "Security notice",
    when: "After a password, email or sign-in method changes, if those notices are turned on in Supabase.",
    alwaysOn: true,
    vars: [...COMMON_VARS, { key: "notice", label: "What changed, like \"Your password was changed.\"" }],
    sample: { name: "Rahim Uddin", email: "rahim@example.com", action: "password_changed_notification" },
    subject: "Security notice from Ignite Lab",
    body:
      `<p>Hi {{name}},</p><p>{{notice}}</p>` +
      `<p ${MUTED}>If this was you, there's nothing to do. If it wasn't, reset your password now and reply to this email.</p>` +
      buttonHtml("{{site_url}}/login", "Open Ignite Lab"),
    footer: AUTH_FOOTER,
  },
  {
    key: "signup_received",
    group: "Old (not sent any more)",
    name: "Sign-up waiting for approval",
    when: "Only if manual approval is turned back on. Accounts are approved automatically now.",
    vars: COMMON_VARS,
    sample: { name: "Rahim Uddin", email: "rahim@example.com" },
    subject: "We got your Ignite Lab sign-up",
    body:
      `<p>Hi {{name}},</p><p>Thanks for signing up. An admin checks every new account before it can use the lab, usually within a day.</p>` +
      `<p>We'll email you as soon as your account is approved. Until then you can sign in, but courses stay locked.</p>`,
  },
  {
    key: "signup_approved",
    group: "Old (not sent any more)",
    name: "Account approved",
    when: "When an admin approves an account by hand.",
    vars: COMMON_VARS,
    sample: { name: "Rahim Uddin", email: "rahim@example.com" },
    subject: "Your Ignite Lab account is approved",
    body: `<p>Hi {{name}},</p><p>Your account is approved. Sign in to start your first course.</p>` + buttonHtml("{{site_url}}/login", "Sign in"),
  },
  {
    key: "signup_rejected",
    group: "Old (not sent any more)",
    name: "Account not approved",
    when: "When an admin rejects an account.",
    vars: COMMON_VARS,
    sample: { name: "Rahim Uddin", email: "rahim@example.com" },
    subject: "About your Ignite Lab sign-up",
    body: `<p>Hi {{name}},</p><p>We couldn't approve your account. If you think this is a mistake, reply to this email and tell us who you are.</p>`,
  },
];

/** Starting point for a new email the admin writes from scratch. */
export const CUSTOM_DEFAULT = {
  vars: COMMON_VARS,
  sample: { name: "Rahim Uddin", email: "rahim@example.com" },
  subject: "News from Ignite Lab",
  body:
    `<p>Hi {{first_name}},</p><p>Write your message here.</p>` +
    buttonHtml("{{site_url}}/dashboard", "Open Ignite Lab") +
    `<p>Thanks,<br>The Ignite Lab team</p>`,
};

export const templateByKey = (key) => TEMPLATES.find((t) => t.key === key) || null;

/** Fill-in values for one email. Returns { text: {...}, blocks: {...} }. */
export function buildVars(key, data = {}, site = "") {
  const d = data || {};
  const name = String(d.name ?? "").trim();
  const text = {
    name: name || "there",
    first_name: firstName(name) || "there",
    email: String(d.email ?? ""),
    site_url: site,
  };
  const blocks = {};

  // Payment emails (payment_received / approved / rejected, admin_new_payment)
  if (d.amount !== undefined || d.transaction_id !== undefined) {
    Object.assign(text, {
      item: String(d.item ?? ""),
      amount: money(d),
      method: String(d.method ?? ""),
      payer_number: String(d.payer_number ?? ""),
      transaction_id: String(d.transaction_id ?? ""),
    });
    blocks.payment_table = paymentTable(d);
  }

  switch (key) {
    case "payment_approved": {
      const cert = d.kind === "certificate";
      text.unlocked_line = cert ? "Your certificate is unlocked." : "Your plan is active now.";
      text.next_url = `${site}${cert ? "/profile" : "/my-plan"}`;
      text.next_label = cert ? "See your certificate" : "See my plan";
      break;
    }
    case "payment_rejected": {
      text.reason = String(d.note ?? "");
      blocks.reason_line = d.note ? `<p><strong>Reason:</strong> ${esc(d.note)}</p>` : "";
      text.next_url = `${site}${d.kind === "certificate" ? "/profile" : "/pricing"}`;
      break;
    }
    case "plan_ending": {
      const days = Number(d.days_left);
      text.when = days <= 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`;
      text.item = String(d.item ?? "plan");
      text.what = d.trial ? "Your free trial" : `Your ${text.item}`;
      text.ends_at = String(d.ends_at ?? "");
      text.days_left = String(Number.isFinite(days) ? days : "");
      text.action_line = d.trial
        ? "Pick a plan to keep everything open."
        : "Renew now and the new period starts when this one ends, so you lose no days.";
      text.next_url = `${site}${d.trial ? "/pricing" : "/my-plan"}`;
      text.next_label = d.trial ? "See plans" : "Renew";
      break;
    }
    case "parent_report": {
      const first = firstName(d.name) || "Your child";
      const passed7 = num(d.passed_7d);
      const tries7 = num(d.tries_7d);
      const runs7 = num(d.code_runs_7d);
      const lastActive = d.last_active ? new Date(String(d.last_active)) : null;
      const daysIdle = lastActive && !Number.isNaN(lastActive.getTime()) ? Math.floor((Date.now() - lastActive.getTime()) / 86400000) : null;
      const inactive = tries7 === 0 && runs7 === 0;
      text.child_name = first;
      text.nudge = inactive ? ": time to get going" : "";
      blocks.summary = inactive
        ? `${esc(first)} didn't practise on Ignite Lab this week.`
        : `This week ${esc(first)} passed <strong>${passed7}</strong> ${passed7 === 1 ? "task" : "tasks"}, made ${plural(tries7, "attempt")} and ran code ${runs7} ${runs7 === 1 ? "time" : "times"}.`;
      blocks.summary_bn = inactive
        ? `এই সপ্তাহে ${esc(first)} Ignite Lab-এ অনুশীলন করেনি।`
        : `এই সপ্তাহে ${esc(first)} ${passed7}টি টাস্ক পাস করেছে এবং ${runs7} বার কোড রান করেছে।`;
      blocks.progress_table = infoTable([
        ["Class", gradeLabel(d.grade)],
        ["Tasks passed this week", String(passed7)],
        ["Attempts this week", String(tries7)],
        ["Code runs this week", String(runs7)],
        ["Live classes (30 days)", String(num(d.classes_30d))],
        ["Tasks passed in total", String(num(d.tasks_passed))],
        ["Points", String(num(d.points))],
        ["Last active", lastActive ? shortDate(d.last_active) : "Not yet"],
        ["Plan", String(d.plan ?? "Free")],
      ]);
      const courses = Array.isArray(d.courses) ? d.courses : [];
      blocks.courses_list = courses.length
        ? `<p style="margin:16px 0 4px;font-weight:600">Courses</p><ul style="margin:0;padding-left:20px">${courses
            .slice(0, 10)
            .map((c) => `<li>${esc(c?.title)}: ${plural(num(c?.passed), "task")} passed</li>`)
            .join("")}</ul>`
        : "";
      blocks.tips = inactive
        ? `<p style="margin:16px 0 4px;font-weight:600">A few ideas</p><ul style="margin:0;padding-left:20px"><li>Agree on two short sessions a week, 20 to 30 minutes each.</li><li>Ask ${esc(
            first,
          )} to show you the robot arm or a program they made.</li><li>Start with one small task; points and badges help keep going.</li></ul>${
            daysIdle !== null && daysIdle > 14 ? `<p>The last activity was ${daysIdle} days ago.</p>` : ""
          }`
        : passed7 > 0
        ? `<p>Well done to ${esc(first)}. A word of praise from you goes a long way.</p>`
        : `<p>${esc(first)} is trying. If a task is hard, the hints and the teacher's review can help.</p>`;
      break;
    }
    case "admin_new_signup": {
      const type = ACCOUNT_TYPES[String(d.account_type ?? "")] ?? String(d.account_type ?? "");
      text.account_type = type;
      text.type_suffix = d.account_type && d.account_type !== "student" ? ` (${type})` : "";
      text.phone = String(d.phone ?? "");
      text.school = String(d.school ?? "");
      blocks.details_table = infoTable([
        ["Email", d.email],
        ["Account type", type],
        ["Phone", d.phone],
        ["School", d.school],
      ]);
      break;
    }
    case "admin_school_request": {
      const wants = REQUEST_KINDS[String(d.kind ?? "")] ?? String(d.kind ?? "Demo");
      Object.assign(text, {
        wants,
        school: String(d.school ?? ""),
        phone: String(d.phone ?? ""),
        students: String(d.students ?? ""),
        from: String(d.school || d.name || ""),
      });
      blocks.details_table = infoTable([
        ["Wants", wants],
        ["Name", d.name],
        ["School", d.school],
        ["Phone", d.phone],
        ["Email", d.email],
        ["Students", d.students],
      ]);
      blocks.message_box = d.message
        ? `<p style="white-space:pre-wrap;background:#f4f4f5;padding:12px;border-radius:8px">${esc(d.message)}</p>`
        : "";
      break;
    }
    default:
      if (String(key).startsWith("auth_")) {
        // Tests and previews have no real link; they point to the sign-in page.
        text.action_url = String(d.action_url || `${site}/login`);
        text.code = String(d.code ?? "");
        text.new_email = String(d.new_email ?? "");
        text.notice = AUTH_NOTICES[String(d.action ?? "")] || "There was a change to your Ignite Lab account.";
      }
      break;
  }
  return { text, blocks };
}

const stripTags = (html) => String(html).replace(/<[^>]+>/g, "");

/**
 * Puts fill-in values into a template string. In the body, text values are
 * escaped and blocks go in as HTML; in the subject everything is plain text.
 * Unknown fill-ins are left out.
 */
export function fill(str, vars, { subject = false } = {}) {
  return String(str ?? "").replace(/\{\{\s*([a-z0-9_]+)\s*\}\}/gi, (_, k) => {
    const key = k.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(vars.blocks, key)) {
      return subject ? stripTags(vars.blocks[key]) : vars.blocks[key];
    }
    if (Object.prototype.hasOwnProperty.call(vars.text, key)) {
      return subject ? vars.text[key] : esc(vars.text[key]);
    }
    return "";
  });
}

/** Fill-ins used in a template that this email type doesn't have. */
export function unknownFillIns(str, allowed) {
  const ok = new Set(allowed.map((v) => v.key));
  const found = new Set();
  String(str ?? "").replace(/\{\{\s*([a-z0-9_]+)\s*\}\}/gi, (_, k) => {
    if (!ok.has(k.toLowerCase())) found.add(k);
    return "";
  });
  return [...found];
}

export function wrap(body, footer = DEFAULT_FOOTER) {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#f4f4f5;font-family:-apple-system,Segoe UI,Roboto,'Hind Siliguri',sans-serif;color:#111827"><div style="max-width:520px;margin:0 auto;padding:32px 16px"><div style="background:#fff;border-radius:12px;padding:28px;line-height:1.55;font-size:15px"><div style="font-weight:700;font-size:17px;margin-bottom:16px">Ignite Lab</div>${body}</div><p style="color:#9ca3af;font-size:12px;text-align:center;margin-top:16px">${esc(
    footer || DEFAULT_FOOTER,
  )}</p></div></body></html>`;
}

export const toText = (html) =>
  String(html)
    .replace(/<a [^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/gi, (_, href, label) => `${label} (${href})`)
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|tr|div|li|h[1-6])>/gi, "\n")
    .replace(/<li[^>]*>/gi, "- ")
    .replace(/<td[^>]*>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

/**
 * The finished email. `override` is an email_templates row (subject/body/
 * footer may be null = use the default). Returns null for an unknown type
 * with no saved template.
 */
export function renderEmail(key, data, site, override = null) {
  const base = templateByKey(key);
  if (!base && !(override && override.subject && override.body)) return null;
  const subjectT = override?.subject || base?.subject || "";
  const bodyT = override?.body || base?.body || "";
  const footer = override?.footer || base?.footer || DEFAULT_FOOTER;
  const vars = buildVars(key, data, site);
  let subject = fill(subjectT, vars, { subject: true }).replace(/\s+/g, " ").trim();
  if (data && data._test) subject = `[Test] ${subject}`;
  const body = fill(bodyT, vars);
  return { subject, body, html: wrap(body, footer), text: toText(body) };
}
