// One way to send an email, used by send-emails and auth-email.
//
// SMTP (Gmail or Brevo) when SMTP_USER and SMTP_PASS are set, otherwise
// Resend (RESEND_API_KEY + EMAIL_FROM). See send-emails/index.ts for the
// list of secrets.

import nodemailer from "npm:nodemailer@6.9.16";

export type Deliver = (to: string, subject: string, html: string, text: string) => Promise<void>;

/** Returns a deliver function, or an error message when nothing is set up. */
export function makeMailer(): { deliver: Deliver } | { error: string } {
  const smtpUser = Deno.env.get("SMTP_USER");
  const smtpPass = (Deno.env.get("SMTP_PASS") || "").replace(/\s+/g, "");
  const useSmtp = !!(smtpUser && smtpPass) && Deno.env.get("EMAIL_PROVIDER") !== "resend";

  if (useSmtp) {
    // SMTP_FROM for services whose login isn't an address (Brevo); Gmail only
    // sends from the signed-in address, so by default the sender is built from it.
    const from = Deno.env.get("SMTP_FROM") || `${Deno.env.get("EMAIL_FROM_NAME") || "Ignite Lab"} <${smtpUser}>`;
    const port = Number(Deno.env.get("SMTP_PORT") || 465);
    const transport = nodemailer.createTransport({
      host: Deno.env.get("SMTP_HOST") || "smtp.gmail.com",
      port,
      secure: port === 465,
      auth: { user: smtpUser, pass: smtpPass },
    });
    return {
      deliver: async (to, subject, html, text) => {
        await transport.sendMail({ from, to, subject, html, text });
      },
    };
  }

  const apiKey = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("EMAIL_FROM");
  if (!apiKey || !from) {
    return { error: "Set SMTP_USER and SMTP_PASS (Gmail or Brevo), or RESEND_API_KEY and EMAIL_FROM" };
  }
  return {
    deliver: async (to, subject, html, text) => {
      const resp = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from, to: [to], subject, html, text }),
      });
      if (!resp.ok) throw new Error(`Resend ${resp.status}: ${(await resp.text()).slice(0, 300)}`);
    },
  };
}
