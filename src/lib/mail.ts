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

export async function sendCode(email: string, code: string) {
  // Keep all visitor-controlled text out of verification mail.
  await transporter.sendMail({
    from: { name: "Shreyansh Jain", address: process.env.SMTP_EMAIL! },
    to: { name: "", address: email },
    subject: "Your portfolio contact code",
    text:
      "Your code is " +
      code +
      ". It expires in 10 minutes. Enter it only on Shreyansh Jain’s portfolio to send your message. If you did not request this, ignore this email.",
    html: `<div style="background:#07111e;color:#effaff;padding:32px;font-family:Arial,sans-serif">
    <p style="color:#8ce6ff">SHREYANSH JAIN &nbsp; / &nbsp; CONTACT</p>
    <h2>Confirm your email</h2>
    <p>Enter this code on the portfolio to send your message.</p>
    <p style="font-size:32px;letter-spacing:6px;font-weight:bold">${code}</p>
    <p>It expires in 10 minutes. Please keep this code private.</p>
    <p>If you didn’t request a code, ignore this email.</p></div>`,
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
  const safeName = escapeHtml(name);

  const safeEmail = escapeHtml(email);

  const safeMessage = escapeHtml(message);

  await transporter.sendMail({
    from: `"Shreyansh Jain Contact" <${process.env.SMTP_EMAIL}>`,

    to: owner,

    replyTo: email,

    subject: subject ? `Portfolio Contact: ${subject}` : `New verified message from ${name}`,

    html: `

<div style="
background:#05070a;
color:white;
padding:32px;
font-family:Arial;
">


<h2 style="color:#00e5ff">

New Verified Transmission

</h2>


<p>
<b>Name:</b> ${safeName}
</p>


<p>
<b>Email:</b> ${safeEmail}
</p>


<hr/>


<p style="
white-space:pre-line;
line-height:1.7;
">

${safeMessage}

</p>


<br/>


<small style="color:#aaa">

Stored securely inside Shreyansh Jain

</small>


</div>

`,
  });
}

/*
|--------------------------------------------------------------------------
| Visitor Confirmation After Verification
|--------------------------------------------------------------------------
*/

export async function sendVisitorConfirmation({ email, name }: { email: string; name: string }) {
  const sender = "shreyansh.security@gmail.com";
  const body =
    "Thanks for reaching out through my portfolio. I’ve received your message and I’ll contact you shortly.";

  await transporter.sendMail({
    from: { name: "Shreyansh Jain", address: sender },
    replyTo: sender,
    to: { name: "", address: email },
    subject: "I received your message — Shreyansh Jain",
    text: `Hi ${name},\n\n${body}\n\nBest,\nShreyansh Jain\n${sender}`,
    html: `<div style="background:#060c18;padding:24px 12px;font-family:Arial,sans-serif;color:#f6f9ff">
      <div style="max-width:490px;margin:auto;padding:28px;background:#0d1929;border:1px solid #284158;border-radius:20px">
        <div style="font-size:12px;letter-spacing:2px;color:#72fae5">SHREYANSH JAIN &nbsp; / &nbsp; CONTACT</div>
        <h1 style="font-size:24px;line-height:1.3;margin:24px 0">Message received<span style="color:#72fae5">.</span></h1>
        <p style="line-height:1.6">Hi ${escapeHtml(name)},</p>
        <p style="line-height:1.6">${body}</p>
        <p style="line-height:1.6;margin-bottom:0">Best,<br>Shreyansh Jain<br>
          <a style="color:#8ad5ff" href="mailto:${sender}">${sender}</a></p>
      </div>
    </div>`,
  });
}
