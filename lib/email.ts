// Sending email (verification links, password resets, reminders). Free tiers only:
//  - BREVO_API_KEY: Brevo, 300 emails/day free. Works with one verified sender address,
//    no domain needed. Recommended for the pilot.
//  - RESEND_API_KEY: Resend, 3,000 emails/month free, but you must own and verify a domain.
// EMAIL_FROM is the sender address (must be verified with the provider), EMAIL_FROM_NAME the
// display name (default "Lively"). With no key, sendEmail returns false and, outside
// production, prints the email to the server console so links can be tested locally.

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
  /** One-tap "stop these emails" link, for reminders (Canada's anti-spam law asks for one). */
  unsubscribeUrl?: string;
}

export function emailProvider(): "brevo" | "resend" | null {
  if (process.env.BREVO_API_KEY && process.env.EMAIL_FROM) return "brevo";
  if (process.env.RESEND_API_KEY && process.env.EMAIL_FROM) return "resend";
  return null;
}

/** Where people can write to whoever runs Lively. Canada's anti-spam law wants it in promotional emails. */
export const mailingAddress = () => (process.env.MAILING_ADDRESS || "").trim();
const senderLine = () => [process.env.OPERATOR_NAME ? `Lively, run by ${process.env.OPERATOR_NAME}` : "Lively, a pilot in London and Toronto, Ontario", mailingAddress(), appUrl("/contact")].filter(Boolean).join(" · ");

export const emailConfigured = () => emailProvider() !== null;

/** Absolute link for emails. Never built from the request Host header (that would let anyone
 * make a reset email point at their own site). */
export function appUrl(path = "/"): string {
  const base =
    process.env.APP_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "") ||
    "http://localhost:3000";
  return base.replace(/\/+$/, "") + (path.startsWith("/") ? path : `/${path}`);
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Plain text to simple branded HTML (links become buttons-free plain links). */
export function textToHtml(text: string): string {
  const body = escapeHtml(text)
    .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#164a3a;font-weight:600">$1</a>')
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px">${p.replace(/\n/g, "<br>")}</p>`)
    .join("");
  return `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#111;max-width:520px;margin:0 auto;padding:24px">
<div style="font-weight:700;font-size:20px;color:#164a3a;margin-bottom:18px">Lively</div>${body}
<p style="margin:24px 0 0;font-size:12px;color:#777">${escapeHtml(senderLine())}</p></div>`;
}

export async function sendEmail(msg: EmailMessage): Promise<boolean> {
  const provider = emailProvider();
  const html = msg.html ?? textToHtml(msg.text);
  const text = `${msg.text}\n\n${senderLine()}`;
  // Mail apps turn these two headers into their own "Unsubscribe" button.
  const headers = msg.unsubscribeUrl ? { "List-Unsubscribe": `<${msg.unsubscribeUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } : undefined;
  if (!provider) {
    if (process.env.NODE_ENV !== "production" && process.env.NODE_ENV !== "test") {
      console.log(`\n[email not sent: no provider configured]\nTo: ${msg.to}\nSubject: ${msg.subject}\n\n${msg.text}\n`);
    }
    return false;
  }
  const fromEmail = process.env.EMAIL_FROM!;
  const fromName = process.env.EMAIL_FROM_NAME || "Lively";
  try {
    const res =
      provider === "brevo"
        ? await fetch("https://api.brevo.com/v3/smtp/email", {
            method: "POST",
            headers: { "api-key": process.env.BREVO_API_KEY!, "content-type": "application/json", accept: "application/json" },
            body: JSON.stringify({ sender: { name: fromName, email: fromEmail }, to: [{ email: msg.to }], subject: msg.subject, textContent: text, htmlContent: html, headers }),
          })
        : await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
            body: JSON.stringify({ from: `${fromName} <${fromEmail}>`, to: [msg.to], subject: msg.subject, text, html, headers }),
          });
    if (!res.ok) console.error(`Email send failed (${provider}): ${res.status} ${(await res.text()).slice(0, 300)}`);
    return res.ok;
  } catch (e) {
    console.error(`Email send failed (${provider})`, e);
    return false;
  }
}
