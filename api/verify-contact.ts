import type { VercelRequest, VercelResponse } from "../src/lib/http.js";
import {
  generateRegistrationOptions,
  generateAuthenticationOptions,
  verifyRegistrationResponse,
  verifyAuthenticationResponse,
} from "@simplewebauthn/server";
import { prisma } from "./lib/prisma.js";
import { hashToken } from "../src/lib/token.js";
import { sendContactNotification, sendVisitorConfirmation } from "../src/lib/mail.js";
import { logSecurityEvent, SECURITY_EVENTS, checkRateLimit } from "../src/lib/security.js";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  const fail = (code = 400) => res.status(code).json({ success: false });
  if (req.method !== "POST") return fail(405);
  try {
    const { origin, hostname: rpID, protocol } = new URL(process.env.SITE_URL!);
    if ((protocol !== "https:" && rpID !== "localhost") || req.headers.origin !== origin)
      return fail(403);
    if (!req.headers["content-type"]?.toLowerCase().startsWith("application/json"))
      return fail(415);
    const { token, step, proof } = req.body ?? {};
    if (
      typeof token !== "string" ||
      !/^[\da-f]{64}$/.test(token) ||
      typeof step !== "string" ||
      !["review", "enroll", "confirm", "email"].includes(step)
    )
      return fail();
    const ip = req.headers["x-forwarded-for"]?.toString().split(",")[0]?.trim() || "unknown";
    if (!(await checkRateLimit({ identifier: "approval:" + ip, limit: 36, windowMinutes: 10 })))
      return fail(429);
    const verificationTokenHash = hashToken(token);
    const find = {
      verificationTokenHash,
      verified: false,
      verificationExpires: { gt: new Date() },
    };
    const draft = await prisma.message.findFirst({ where: find });
    if (!draft) return fail(410);
    const id = draft.id;
    // The server controls the mode. A client cannot downgrade a passkey request.
    if (process.env.CONTACT_PASSKEYS !== "on") {
      if (step === "review")
        return res.status(200).json({
          success: true,
          step: "email",
          draft: { name: draft.name, email: draft.email, message: draft.message },
        });
      if (step !== "email") return fail();
      const result = await prisma.message.updateMany({
        where: { ...find, id },
        data: {
          verified: true,
          verifiedAt: new Date(),
          verificationTokenHash: null,
          verificationExpires: null,
        },
      });
      if (result.count !== 1) return fail(409);
    } else {
      if (step === "email") return fail();
      const emailHash = hashToken(draft.email);
      const saved = await prisma.contactPasskey.findUnique({ where: { emailHash } });

      if (step === "review") {
        const options = saved
          ? await generateAuthenticationOptions({
              rpID,
              timeout: 90000,
              userVerification: "required",
              allowCredentials: [{ id: saved.credentialId }],
            })
          : await generateRegistrationOptions({
              rpID,
              rpName: "Shreyansh Jain",
              userName: draft.email,
              timeout: 90000,
              attestationType: "none",
              authenticatorSelection: { userVerification: "required", residentKey: "preferred" },
            });
        const result = await prisma.message.updateMany({
          where: { ...find, id, approvalAttempts: { lt: 8 } },
          data: {
            approvalChallenge: options.challenge,
            approvalExpires: new Date(Date.now() + 180000),
            approvalAttempts: { increment: 1 },
          },
        });
        if (!result.count) return fail(429);
        return res.status(200).json({
          success: true,
          step: saved ? "confirm" : "enroll",
          options,
          draft: { name: draft.name, message: draft.message, email: draft.email },
        });
      }
      const challenge = draft.approvalChallenge;
      if (
        !challenge ||
        !proof ||
        typeof proof !== "object" ||
        !("id" in proof) ||
        typeof proof.id !== "string" ||
        JSON.stringify(proof).length > 65536
      )
        return fail();
      // Claim this challenge once, even when the browser returns an invalid proof.
      const claimed = await prisma.message.updateMany({
        where: { ...find, id, approvalChallenge: challenge, approvalExpires: { gt: new Date() } },
        data: { approvalChallenge: null, approvalExpires: null },
      });
      if (claimed.count !== 1) return fail(409);
      const expected = {
        expectedOrigin: origin,
        expectedRPID: rpID,
        expectedChallenge: challenge,
        requireUserVerification: true,
      };
      if (step === "enroll") {
        if (saved) return fail(409);
        const registration = await verifyRegistrationResponse({
          ...expected,
          response: proof as Parameters<typeof verifyRegistrationResponse>[0]["response"],
        }).catch(() => null);
        if (!registration?.verified || !registration.registrationInfo?.userVerified) return fail();
        const key = registration.registrationInfo.credential;
        // Registration alone never authorizes delivery. Require a separate signed assertion.
        await prisma.contactPasskey.create({
          data: {
            emailHash,
            credentialId: key.id,
            publicKey: Buffer.from(key.publicKey).toString("base64url"),
            counter: BigInt(key.counter),
          },
        });
        return res.status(200).json({ success: true, step: "registered" });
      }
      if (!saved || proof.id !== saved.credentialId) return fail();
      const auth = await verifyAuthenticationResponse({
        ...expected,
        response: proof as Parameters<typeof verifyAuthenticationResponse>[0]["response"],
        credential: {
          id: saved.credentialId,
          publicKey: new Uint8Array(Buffer.from(saved.publicKey, "base64url")),
          counter: Number(saved.counter),
        },
      }).catch(() => null);
      if (!auth?.verified || !auth.authenticationInfo.userVerified) return fail();
      const verified = await prisma.$transaction(async (tx) => {
        const updated = await tx.message.updateMany({
          where: { ...find, id, approvalChallenge: null, verificationExpires: { gt: new Date() } },
          data: {
            verified: true,
            verifiedAt: new Date(),
            verificationTokenHash: null,
            verificationExpires: null,
          },
        });
        if (updated.count !== 1) return false;
        await tx.contactPasskey.update({
          where: { emailHash, credentialId: saved.credentialId, counter: saved.counter },
          data: { counter: BigInt(auth.authenticationInfo.newCounter) },
        });
        return true;
      });
      if (!verified) return fail(409);
    }
    const { name, email, subject, message } = draft;
    const results = await Promise.allSettled([
      sendContactNotification({ name, email, subject, message }),
      sendVisitorConfirmation({ name, email }),
      logSecurityEvent({ event: SECURITY_EVENTS.EMAIL_VERIFIED, metadata: { messageId: id } }),
    ]);
    if (results.some((r) => r.status === "rejected"))
      console.error("Verified contact follow-up failed", id);
    return res.status(200).json({ success: true, step: "delivered" });
  } catch {
    console.error("Contact approval failed");
    return fail(500);
  }
}
