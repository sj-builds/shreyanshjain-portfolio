import { randomUUID } from "node:crypto";
import { prisma } from "../../api/lib/prisma.js";

/*
|--------------------------------------------------------------------------
| Security Events
|--------------------------------------------------------------------------
*/

export const SECURITY_EVENTS = {
  CONTACT_CREATED: "CONTACT_CREATED",

  EMAIL_VERIFIED: "EMAIL_VERIFIED",

  INVALID_TOKEN: "INVALID_TOKEN",

  RATE_LIMIT_BLOCKED: "RATE_LIMIT_BLOCKED",

  BOT_BLOCKED: "BOT_BLOCKED",

  ADMIN_ACTION: "ADMIN_ACTION",
} as const;

/*
|--------------------------------------------------------------------------
| Security Logger
|--------------------------------------------------------------------------
*/

export async function logSecurityEvent({
  event,

  email,

  ipAddress,

  metadata,
}: {
  event: string;

  email?: string;

  ipAddress?: string;

  metadata?: object;
}) {
  await prisma.securityLog.create({
    data: {
      event,

      email,

      ipAddress,

      metadata,
    },
  });
}

/*
|--------------------------------------------------------------------------
| Rate Limit Checker
|--------------------------------------------------------------------------
*/

export async function checkRateLimit({
  identifier,

  limit = 5,

  windowMinutes = 15,
}: {
  identifier: string;

  limit?: number;

  windowMinutes?: number;
}) {
  // A single database operation also covers parallel serverless invocations.
  const now = new Date();
  const expires = new Date(now.getTime() + windowMinutes * 60000);
  const rows = await prisma.$queryRaw<{ attempts: number }[]>`
    INSERT INTO "RateLimit" ("id","identifier","attempts","expiresAt","updatedAt")
    VALUES (${randomUUID()},${identifier},1,${expires},${now})
    ON CONFLICT ("identifier") DO UPDATE SET
      "attempts" = CASE WHEN "RateLimit"."expiresAt" <= ${now} THEN 1 ELSE "RateLimit"."attempts" + 1 END,
      "expiresAt" = CASE WHEN "RateLimit"."expiresAt" <= ${now} THEN ${expires} ELSE "RateLimit"."expiresAt" END,
      "updatedAt" = ${now}
    WHERE "RateLimit"."expiresAt" <= ${now} OR "RateLimit"."attempts" < ${limit}
    RETURNING "attempts"
  `;
  return rows.length === 1;
}

/*
|--------------------------------------------------------------------------
| Email Format Validation
|--------------------------------------------------------------------------
*/

export function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/*
|--------------------------------------------------------------------------
| Basic Input Sanitizer
|--------------------------------------------------------------------------
*/

export function sanitizeInput(value: string) {
  return value

    .trim()

    .replace(/[<>]/g, "");
}

/*
|--------------------------------------------------------------------------
| Honeypot Bot Detection
|--------------------------------------------------------------------------
*/

export function detectBot(honeypot?: string) {
  return Boolean(honeypot && honeypot.length > 0);
}
