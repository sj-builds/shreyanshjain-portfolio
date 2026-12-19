import nodemailer from "nodemailer";

const port = Number(process.env.SMTP_PORT || 465);
const host =
  process.env.SMTP_HOST ||
  (process.env.SMTP_EMAIL?.endsWith("@gmail.com") ? "smtp.gmail.com" : undefined);
export const mailConfigured = Boolean(
  host &&
  Number.isInteger(port) &&
  port > 0 &&
  port <= 65535 &&
  process.env.SMTP_EMAIL &&
  process.env.SMTP_PASSWORD,
);
const owner = process.env.OWNER_EMAIL || "shreyansh.security@gmail.com";

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

/*
|--------------------------------------------------------------------------
| Gmail SMTP Transport
|--------------------------------------------------------------------------
*/

export const transporter = nodemailer.createTransport({
  host,

  port,

  secure: port === 465,
  requireTLS: true,
  connectionTimeout: 7000,
  greetingTimeout: 6000,
  socketTimeout: 10000,

  auth: {
    user: process.env.SMTP_EMAIL,

    pass: process.env.SMTP_PASSWORD,
  },

  pool: true,

  maxConnections: 5,

  maxMessages: 100,
});

/*
|--------------------------------------------------------------------------
| Verify SMTP Connection
|--------------------------------------------------------------------------
*/

export async function verifyMailConnection() {
  try {
    await transporter.verify();

    return true;
  } catch {
    return false;
  }
}

const from = { name: "Shreyansh Jain", address: process.env.SMTP_EMAIL! };

// Use live text, inline styles and a plain-text alternative. No remote images,
// tracking pixels or links are needed to read or verify a message.
function letter(title: string, content: string) {
  // Keep the heading readable against the solid background in mail clients
  // that don't support gradients. The horizon is purely decorative.
  return `<div style="background:#eff3f8;padding:24px 8px;font:16px/1.6 Arial,sans-serif;color:#24344c">
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" align="center" style="max-width:540px;margin:0 auto;border-spacing:0;table-layout:fixed;background:#ffffff;border-radius:18px;box-shadow:0 8px 30px #0b284610">
      <tr><td bgcolor="#081327" style="padding:23px 24px 38px;border-radius:18px 18px 0 0;color:#ffffff;background-color:#081327;background-image:
        radial-gradient(circle at 84% 21%,white 1px,transparent 2px),
        radial-gradient(circle at 62% 17%,#87cbfb 1px,transparent 1.5px),
        radial-gradient(circle at 92% 47%,#b6eaff 1px,transparent 1.5px),
        radial-gradient(circle at 72% 35%,#779ace 1px,transparent 1.5px),
        radial-gradient(ellipse 86% 100% at 89% 169%,#071129 66%,#134074 77%,#55c8fe 80%,#c7fff6 81%,#2e90d1 82%,#123364 85%,transparent 96%),
        radial-gradient(ellipse at 90% 100%,#224b89,transparent 74%)">
        <p style="margin:0 0 23px;font-size:14px;font-weight:bold;line-height:26px;color:#dceafa"><span style="font:bold italic 25px Arial,sans-serif;letter-spacing:-2px;color:#ffffff;vertical-align:middle">SJ<span style="color:#71f5df">.</span></span>&nbsp;&nbsp;&nbsp; Shreyansh Jain</p>
        <h1 style="margin:0;font-size:26px;line-height:1.15;letter-spacing:-0.8px;color:#ffffff">${title}<span style="color:#71f5df">.</span></h1>
      </td></tr>
      <tr><td bgcolor="#ffffff" style="padding:26px 24px;border-radius:0 0 18px 18px;font:16px/1.6 Arial,sans-serif;word-break:break-word;overflow-wrap:anywhere;color:#24344c">${content}</td></tr>
    </table>
  </div>`;
}

export async function sendCode(email: string, code: string) {
  const instructions =
    "Enter this code on Shreyansh Jain’s portfolio to send your message. It expires in 10 minutes.";
  const note =
    "If you didn’t request a code, you can ignore this email. Your message won’t be sent without verification.";
  await transporter.sendMail({
    from,
    to: { name: "", address: email },
    subject: "Verification code for your portfolio message",
    text: `Your code is ${code}.\n\n${instructions}\n\n${note}`,
    html: letter(
      "Confirm your email",
      `<p style="margin:0">${instructions}</p>
      <p style="font:700 32px/1.3 monospace;letter-spacing:5px;color:#093e50;background:#ecfaf8;border:1px solid #b4e6e0;margin:22px 0;padding:16px 5px;text-align:center;border-radius:12px">${code}</p>
      <p style="font-size:14px;color:#526277;margin-bottom:0">${note}</p>`,
    ),
  });
}

export async function sendContactNotification({
  name,
  email,
  subject,
  message,
}: {
  name: string;
  email: string;
  subject?: string | null;
  message: string;
}) {
  const topic = subject?.trim();
  // Only the verified address goes into Reply-To. Keep user-supplied copy
  // in the body, including subjects from older submissions.
  await transporter.sendMail({
    from,
    to: owner,
    replyTo: email,
    subject: "New message from your portfolio",
    text: `${name} sent a message through your portfolio.\n${email} (verified)\n\n${topic ? topic + "\n\n" : ""}${message}\n\nReply to this email to contact the sender.`,
    html: letter(
      "New portfolio message",
      `<p style="margin:0 0 18px"><strong style="font-size:18px;color:#10233d">${escapeHtml(name)}</strong><br><span style="font-size:14px;color:#136558">${escapeHtml(email)} · Verified</span></p>
      ${topic ? "<p><strong>" + escapeHtml(topic) + "</strong></p>" : ""}
      <div style="padding:16px;background:#f3f8fc;border-left:3px solid #239686;border-radius:0 10px 10px 0;word-break:break-word">${escapeHtml(message).replace(/\r?\n/g, "<br>")}</div>
      <p style="font-size:14px;color:#526277;margin-bottom:0">Reply to this email to contact the sender.</p>`,
    ),
  });
}

export async function sendVisitorConfirmation({ email, name }: { email: string; name: string }) {
  const body =
    "Thanks for getting in touch through my portfolio. I’ve received your message. If you’d like to add anything, just reply to this email.";
  await transporter.sendMail({
    from,
    replyTo: from.address,
    to: { name: "", address: email },
    subject: "Thanks for your message",
    text: `Hi ${name},\n\n${body}\n\nBest,\nShreyansh Jain`,
    html: letter(
      "Message received",
      `<p style="margin:0;font-weight:bold">Hi ${escapeHtml(name)},</p>
      <p>${body}</p>
      <p style="margin:22px 0 0;padding-top:18px;border-top:1px solid #dee7ef">Best,<br><strong style="color:#10233d">Shreyansh Jain</strong></p>`,
    ),
  });
}
