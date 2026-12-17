// Local fixtures only. SMTP is replaced before either route is invoked.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes, generateKeyPairSync, sign } from "node:crypto";
import { isoCBOR } from "@simplewebauthn/server/helpers";
const origin = "https://portfolio.example";
Object.assign(process.env, {
  NODE_ENV: "test",
  DATABASE_URL: "postgresql://localhost/test",
  SITE_URL: origin,
  OWNER_EMAIL: "owner@example.invalid",
  CONTACT_PASSKEYS: "on",
  SMTP_HOST: "localhost",
  SMTP_PORT: "465",
  SMTP_EMAIL: "owner@example.invalid",
  SMTP_PASSWORD: "fixture",
});
const encode = (v) => Buffer.from(v).toString("base64url");
const sha = (v) => createHash("sha256").update(v).digest();
let draft, key;
const sent = [];
function matches(where) {
  return Object.entries(where).every(([k, v]) => {
    if (v && typeof v === "object" && "gt" in v) return draft[k] > v.gt;
    if (v && typeof v === "object" && "lt" in v) return draft[k] < v.lt;
    return draft[k] === v;
  });
}
const db = {
  securityLog: { create: async () => ({}) },
  rateLimit: { findUnique: async () => null, upsert: async () => ({}) },
  contactPasskey: {
    findUnique: async ({ where }) => (key?.emailHash === where.emailHash ? key : null),
    create: async ({ data }) => {
      assert(!key);
      key = data;
    },
    update: async ({ data }) => Object.assign(key, data),
  },
  message: {
    create: async ({ data }) =>
      (draft = {
        ...data,
        id: "demo",
        approvalAttempts: 0,
        approvalChallenge: null,
        approvalExpires: null,
      }),
    deleteMany: async () => ({ count: 0 }),
    findFirst: async ({ where }) => (matches(where) ? { ...draft } : null),
    updateMany: async ({ where, data }) => {
      if (!matches(where)) return { count: 0 };
      for (const [k, v] of Object.entries(data))
        draft[k] = v?.increment ? draft[k] + v.increment : v;
      return { count: 1 };
    },
  },
  $transaction: async (fn) => fn(db),
};
globalThis.prisma = db;
const { transporter } = await import("../src/lib/mail.ts");
transporter.sendMail = async (mail) => sent.push(mail);
const { default: contact } = await import("../api/contact.ts");
const { default: verify } = await import("../api/verify-contact.ts");
const { prisma } = await import("../api/lib/prisma.ts");
assert.equal(prisma, db);
async function request(handler, body, method = "POST", site = origin) {
  const req = {
    method,
    body,
    headers: { origin: site, "content-type": "application/json", "user-agent": "fixture" },
  };
  const result = {};
  await handler(req, {
    setHeader() {},
    status(code) {
      result.status = code;
      return this;
    },
    json(data) {
      result.data = data;
    },
  });
  return result;
}
async function submit() {
  const response = await request(contact, {
    name: "Test visitor",
    email: "visitor@example.invalid",
    message: "Sample message for local tests",
    subject: "Fixture",
    honeypot: "",
  });
  assert.equal(response.status, 200);
  const token = sent.at(-1).html.match(/#token=(\w{64})/)[1];
  assert.equal(draft.verificationTokenHash, sha(token).toString("hex"));
  return token;
}
test("Review, register, then confirm a draft with a user-verified passkey", async () => {
  const token = await submit();
  const review = () => request(verify, { step: "review", token });
  assert.equal((await request(verify, { token }, "GET")).status, 405);
  assert.equal(
    (await request(verify, { step: "review", token }, "POST", "https://elsewhere.example")).status,
    403,
  );
  assert.equal((await request(verify, { token, step: "email" })).status, 400);
  const enrolling = await review();
  assert.equal(enrolling.data.step, "enroll");
  assert.equal(enrolling.data.options.authenticatorSelection.userVerification, "required");
  const id = randomBytes(32);
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const jwk = publicKey.export({ format: "jwk" });
  const point = (k) => new Uint8Array(Buffer.from(jwk[k], "base64url"));
  const pub = isoCBOR.encode(
    new Map([
      [1, 2],
      [3, -7],
      [-1, 1],
      [-2, point("x")],
      [-3, point("y")],
    ]),
  );
  const clientData = (type, challenge) =>
    Buffer.from(JSON.stringify({ type, challenge, origin, crossOrigin: false }));
  const rp = sha(new URL(origin).hostname);
  const header = (flags, count) => Buffer.concat([rp, Buffer.from([flags, 0, 0, 0, count])]);
  const authData = Buffer.concat([
    header(69, 0),
    Buffer.alloc(16),
    Buffer.from([0, id.length]),
    id,
    pub,
  ]);
  const attestation = isoCBOR.encode(
    new Map([
      ["fmt", "none"],
      ["authData", new Uint8Array(authData)],
      ["attStmt", new Map()],
    ]),
  );
  const common = {
    id: encode(id),
    rawId: encode(id),
    type: "public-key",
    clientExtensionResults: {},
  };
  const enroll = await request(verify, {
    token,
    step: "enroll",
    proof: {
      ...common,
      response: {
        clientDataJSON: encode(clientData("webauthn.create", enrolling.data.options.challenge)),
        attestationObject: encode(attestation),
      },
    },
  });
  assert.equal(enroll.data.step, "registered");
  assert.equal(draft.verified, false);
  assert.equal(sent.length, 1);
  function proof(challenge, flags = 5) {
    const client = clientData("webauthn.get", challenge);
    const authenticatorData = header(flags, 1);
    const signature = sign("sha256", Buffer.concat([authenticatorData, sha(client)]), privateKey);
    return {
      ...common,
      response: {
        clientDataJSON: encode(client),
        authenticatorData: encode(authenticatorData),
        signature: encode(signature),
      },
    };
  }
  const confirm = (proof) => request(verify, { step: "confirm", token, proof });
  const first = (await review()).data;
  assert.equal(first.options.userVerification, "required");
  assert.equal((await confirm(proof(first.options.challenge, 1))).status, 400);
  assert.equal(draft.verified, false);
  const second = (await review()).data;
  assert.equal(second.step, "confirm");
  assert.equal((await confirm(proof(first.options.challenge))).status, 400);
  assert.equal(sent.length, 1);
  const challenge = (await review()).data.options.challenge;
  const signed = proof(challenge);
  const responses = await Promise.all([confirm(signed), confirm(signed)]);
  assert.equal(responses.filter((x) => x.status === 200).length, 1);
  assert.equal(draft.verified, true);
  assert.equal(key.counter, 1n);
  assert.equal(sent.length, 3);
  assert.equal(sent[1].to, process.env.OWNER_EMAIL);
  assert.equal((await confirm(signed)).status, 410);
  assert.equal(sent.length, 3);
  const next = await submit();
  assert.equal((await request(verify, { token: next, step: "review" })).data.step, "confirm");
  draft.verificationExpires = new Date(0);
  assert.equal((await request(verify, { token: next, step: "review" })).status, 410);
  assert.equal(draft.verified, false);
});

test("Existing email inbox works before the migration and a review never sends", async () => {
  delete process.env.CONTACT_PASSKEYS;
  db.contactPasskey.findUnique = () => {
    throw Error("Passkey table absent");
  };
  const token = await submit();
  const before = sent.length;
  const review = await request(verify, { token, step: "review" });
  assert.equal(review.data.step, "email");
  assert.equal(review.data.draft.message, draft.message);
  assert.equal(draft.verified, false);
  assert.equal(sent.length, before);
  const approve = () => request(verify, { token, step: "email" });
  const results = await Promise.all([approve(), approve()]);
  assert.equal(results.filter((x) => x.status === 200).length, 1);
  assert.equal(sent.length, before + 2);
  assert.equal((await approve()).status, 410);
});
