import "dotenv/config";
import type { VercelRequest, VercelResponse } from "../src/lib/http.js";
import {
  generateSecureToken,
  generateOtp,
  hashOtp,
  hashToken,
  createExpiry,
  secureCompare,
} from "../src/lib/token.js";
import { contactSchema } from "../src/lib/validation.js";
import {
  mailConfigured,
  sendCode,
  sendContactNotification,
  sendVisitorConfirmation,
  verifyMailConnection,
} from "../src/lib/mail.js";

const site = process.env.SITE_URL || "https://shreyanshjain.vercel.app";
let health: { until: number; result: Promise<boolean> } | undefined;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  const fail = (status: number, error: string) =>
    res.status(status).json({ success: false, error });
  const ok = (data: Record<string, unknown>) => res.status(200).json({ success: true, ...data });
  const unavailable = () => fail(503, "UNAVAILABLE");
  if (req.method !== "POST" && req.method !== "GET") return fail(405, "METHOD");
  try {
    if (
      !process.env.DATABASE_URL ||
      !mailConfigured ||
      (process.env.CONTACT_PASSKEYS === "on" && !process.env.SITE_URL)
    )
      return unavailable();
    const { origin, hostname, protocol } = new URL(site);
    if (protocol !== "https:" && hostname !== "localhost") return unavailable();
    const { prisma } = await import("./lib/prisma.js");
    if (req.method === "GET") {
      // Cache a delivery preflight per warm instance. Never send mail on GET.
      if (!health || Date.now() >= health.until) {
        health = {
          until: Date.now() + 120000,
          result: Promise.all([
            prisma.message.findFirst({ select: { id: true } }),
            prisma.rateLimit.findFirst({ select: { id: true } }),
            verifyMailConnection(),
          ])
            .then(([, , ready]) => ready)
            .catch(() => false),
        };
      }
      return (await health.result) ? ok({ ready: true }) : unavailable();
    }
    if (req.headers.origin !== origin) return fail(403, "ORIGIN");
    if (req.headers["content-type"]?.split(";")[0].trim().toLowerCase() !== "application/json")
      return fail(415, "TYPE");
    const { step, id } = req.body ?? {};
    const code = typeof req.body?.code === "string" ? req.body.code : "";
    const ip =
      req.headers["x-vercel-forwarded-for"]?.toString().split(",")[0]?.trim() ||
      req.headers["x-forwarded-for"]?.toString().split(",")[0]?.trim() ||
      "unknown";
    const { checkRateLimit, detectBot, logSecurityEvent, SECURITY_EVENTS } =
      await import("../src/lib/security.js");
    const audit = (event: string, messageId: string) =>
      logSecurityEvent({ event, metadata: { messageId } }).catch(() => undefined);
    const expired = () => fail(410, "EXPIRED");
    const limited = () => fail(429, "RATE_LIMIT");
    const invalid = () => fail(400, "INVALID_INPUT");
    const throttle = async (email: string) => {
      const recipient = hashToken(email);
      if (!(await checkRateLimit({ identifier: "send:" + hashToken(ip), limit: 8 })))
        return "RATE_LIMIT";
      if (
        !(await checkRateLimit({ identifier: "cooldown:" + recipient, limit: 1, windowMinutes: 1 }))
      )
        return "COOLDOWN";
      if (!(await checkRateLimit({ identifier: "recipient:" + recipient, limit: 3 })))
        return "RATE_LIMIT";
      return null;
    };
    async function issue(email: string, draftId: string, previous?: string, expires?: Date | null) {
      const block = await throttle(email);
      if (block) return fail(429, block);
      let next = generateOtp();
      while (previous?.endsWith(hashOtp(draftId, next))) next = generateOtp();
      const verificationExpires = createExpiry(10);
      const verificationTokenHash = "otp:0:" + hashOtp(draftId, next);
      const data = { verificationTokenHash, verificationExpires };
      if (previous) {
        const changed = await prisma.message.updateMany({
          where: {
            id: draftId,
            verified: false,
            verificationTokenHash: previous,
            verificationExpires: { gt: new Date() },
          },
          data,
        });
        if (changed.count !== 1) return expired();
      } else {
        const payload = contactSchema.parse(req.body);
        await prisma.message.deleteMany({
          where: { verified: false, verificationExpires: { lt: new Date() } },
        });
        await prisma.message.create({
          data: {
            ...data,
            id: draftId,
            name: payload.name,
            email,
            message: payload.message,
            subject: "Portfolio enquiry",
            verified: false,
            ipAddress: ip,
            userAgent: req.headers["user-agent"]?.slice(0, 256),
          },
        });
      }
      try {
        await sendCode(email, next);
      } catch {
        await prisma.message.updateMany({
          where: { id: draftId, verified: false, verificationTokenHash },
          data: previous
            ? { verificationTokenHash: previous, verificationExpires: expires }
            : { verificationExpires: new Date(0), verificationTokenHash: null },
        });
        return unavailable();
      }
      await audit(SECURITY_EVENTS.CONTACT_CREATED, draftId);
      return ok({
        step: "code",
        id: draftId,
        expiresIn: Math.max(0, Math.floor((verificationExpires.getTime() - Date.now()) / 1000)),
        resendIn: 60,
      });
    }
    if (step === "request") {
      const result = contactSchema.safeParse(req.body);
      if (!result.success || detectBot(result.data.honeypot)) return invalid();
      return await issue(result.data.email, generateSecureToken());
    }
    if (
      (step !== "verify" && step !== "resend") ||
      typeof id !== "string" ||
      !/^[a-f0-9]{64}$/.test(id)
    )
      return invalid();
    if (step === "verify" && !/^\d{6}$/.test(code)) return invalid();
    if (
      !(await checkRateLimit({
        identifier: "verify:" + hashToken(ip),
        limit: 40,
        windowMinutes: 10,
      }))
    )
      return limited();
    const draft = await prisma.message.findFirst({
      where: { id, verified: false, verificationExpires: { gt: new Date() } },
    });
    const previous = draft?.verificationTokenHash;
    const match = previous?.match(/^otp:([0-4]):([a-f0-9]{64})$/);
    if (!draft || !match || !previous) return expired();
    if (step === "resend") return await issue(draft.email, id, previous, draft.verificationExpires);
    // Only the first write for this exact code revision may count a guess or send.
    const where = {
      id,
      verified: false,
      verificationTokenHash: previous,
      verificationExpires: { gt: new Date() },
    };
    if (!secureCompare(match[2], hashOtp(id, code))) {
      const count = Number(match[1]) + 1;
      const result = await prisma.message.updateMany({
        where,
        data:
          count >= 5
            ? { verificationExpires: new Date(0), verificationTokenHash: null }
            : { verificationTokenHash: "otp:" + count + ":" + match[2] },
      });
      if (result.count !== 1 || count >= 5) return expired();
      return res.status(400).json({ success: false, error: "WRONG_CODE", remaining: 5 - count });
    }
    const token = process.env.CONTACT_PASSKEYS === "on" ? generateSecureToken() : null;
    const result = await prisma.message.updateMany({
      where,
      data: token
        ? { verificationTokenHash: hashToken(token), verificationExpires: createExpiry(10) }
        : {
            verified: true,
            verifiedAt: new Date(),
            verificationExpires: null,
            verificationTokenHash: null,
          },
    });
    if (result.count !== 1) return expired();
    if (token) return ok({ step: "passkey", token });
    // Only the winning verified write may notify either address. Keep failures independent.
    await Promise.all([
      audit(SECURITY_EVENTS.EMAIL_VERIFIED, id),
      sendContactNotification(draft).catch(() => audit("CONTACT_NOTIFICATION_FAILED", id)),
      sendVisitorConfirmation(draft).catch(() => audit("CONTACT_CONFIRMATION_FAILED", id)),
    ]);
    return ok({ step: "delivered" });
  } catch {
    return unavailable();
  }
}
