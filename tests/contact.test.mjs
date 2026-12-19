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
let rejectRate = "";
const db = {
  $queryRaw: async (_sql, _uuid, identifier) =>
    rejectRate && identifier.startsWith(rejectRate) ? [] : [{ attempts: 1 }],
  securityLog: { create: async () => ({}) },
  rateLimit: {
    findFirst: async () => null,
    findUnique: async () => null,
    upsert: async () => ({}),
  },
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
        id: data.id ?? "demo",
        approvalAttempts: 0,
        approvalChallenge: null,
        approvalExpires: null,
      }),
    deleteMany: async () => ({ count: 0 }),
    findFirst: async ({ where }) => (!where || matches(where) ? { ...draft } : null),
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
let failMail = false;
let failedRecipient;
transporter.verify = async () => true;
transporter.sendMail = async (mail) => {
  if (failMail || (failedRecipient && (mail.to.address ?? mail.to) === failedRecipient))
    throw new Error("simulated");
  sent.push(mail);
};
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
const sample = {
  step: "request",
  name: "Test visitor",
  email: "visitor@example.invalid",
  message: "Sample message for local tests",
  honeypot: "",
};
function assertReceipt(mail) {
  assert.deepEqual(mail.from, { name: "Shreyansh Jain", address: process.env.SMTP_EMAIL });
  assert.equal(mail.replyTo, mail.from.address);
  assert.equal(mail.to.address, sample.email);
  for (const content of [mail.text, mail.html]) {
    assert.ok(content.includes(sample.name));
    assert.ok(content.includes("I’ve received your message"));
    assert.ok(content.includes("reply to this email"));
    assert.ok(!content.includes(sample.message));
    assert.ok(!content.includes("Your code is"));
  }
}
function assertNotification(mail) {
  assert.equal(mail.from.address, process.env.SMTP_EMAIL);
  assert.equal(mail.to, process.env.OWNER_EMAIL);
  assert.equal(mail.replyTo, sample.email);
  assert.equal(mail.subject, "New message from your portfolio");
  for (const content of [mail.text, mail.html]) {
    assert.ok(content.includes(sample.name));
    assert.ok(content.includes(sample.email));
    assert.ok(content.includes(sample.message));
    assert.ok(!content.includes("Your code is"));
  }
}
async function issue() {
  const response = await request(contact, sample);
  assert.equal(response.status, 200);
  const code = sent.at(-1).text.match(/is (\d{6})/)[1];
  const verification = sent.at(-1);
  assert.equal(verification.from.address, process.env.SMTP_EMAIL);
  assert.equal(verification.to.address, sample.email);
  for (const content of [verification.text, verification.html]) {
    assert.ok(content.includes(code) && content.includes("10 minutes"));
    assert.ok(!content.includes(sample.message) && !content.includes(sample.name));
  }
  assert.match(draft.verificationTokenHash, /^otp:0:[0-9a-f]{64}$/);
  assert.equal(response.data.code, undefined);
  assert.equal(response.data.id, draft.id);
  return { id: draft.id, step: "verify", code };
}
async function submit() {
  const proof = await issue();
  const response = await request(contact, proof);
  assert.equal(response.data.step, "passkey");
  const token = response.data.token;
  assert.equal(draft.verificationTokenHash, sha(token).toString("hex"));
  assert.equal(draft.verified, false);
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
  assertNotification(sent[1]);
  assertReceipt(sent[2]);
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
  // Seed a link issued by the previous deployment.
  const token = randomBytes(32).toString("hex");
  await db.message.create({
    data: {
      ...sample,
      verified: false,
      verificationTokenHash: sha(token).toString("hex"),
      verificationExpires: new Date(Date.now() + 30000),
    },
  });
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
  assertReceipt(sent.at(-1));
  assert.equal((await approve()).status, 410);
});

test("Preflight does not send. Reject bots, cross-site requests and incorrect codes", async () => {
  const before = sent.length;
  assert.equal((await request(contact, {}, "GET")).data.ready, true);
  assert.equal((await request(contact, sample, "POST", "https://fake.example")).status, 403);
  assert.equal((await request(contact, { ...sample, honeypot: "spam" })).status, 400);
  rejectRate = "cooldown:";
  assert.equal((await request(contact, sample)).status, 429);
  rejectRate = "";
  assert.equal(sent.length, before);
  const proof = await issue();
  assert.equal((await request(contact, { ...proof, code: Number(proof.code) })).status, 400);
  const wrong = { ...proof, code: proof.code === "000000" ? "000001" : "000000" };
  for (let i = 1; i <= 4; i++) assert.equal((await request(contact, wrong)).data.remaining, 5 - i);
  assert.equal((await request(contact, wrong)).status, 410);
  assert.equal((await request(contact, proof)).status, 410);
  assert.equal(draft.verified, false);
  assert.equal(sent.length, before + 1);
});
test("Resend retires the old code, only one concurrent submission reaches the inbox", async () => {
  const proof = await issue();
  assert.equal((await request(contact, { step: "resend", id: proof.id })).status, 200);
  const code = sent.at(-1).text.match(/is (\d{6})/)[1];
  assert.notEqual(code, proof.code);
  assert.equal((await request(contact, proof)).status, 400);
  const before = sent.length;
  const verify = () =>
    request(contact, { ...proof, code, email: "altered@example.invalid", message: "altered" });
  const results = await Promise.all([verify(), verify(), verify()]);
  assert.equal(results.filter((x) => x.data.step === "delivered").length, 1);
  assert.equal(sent.length, before + 2);
  assertNotification(sent[before]);
  assertReceipt(sent[before + 1]);
  assert.equal(draft.message, sample.message);
  assert.equal(draft.verified, true);
  assert.equal(draft.verificationTokenHash, null);
  assert.equal((await verify()).status, 410);
  assert.equal(sent.length, before + 2);
});
test("A failed receipt or owner notification cannot undo or duplicate a verified submission", async () => {
  delete process.env.CONTACT_PASSKEYS;
  for (const address of [sample.email, process.env.OWNER_EMAIL]) {
    const proof = await issue();
    const before = sent.length;
    failedRecipient = address;
    try {
      assert.equal((await request(contact, proof)).data.step, "delivered");
      assert.equal(draft.verified, true);
      assert.equal((await request(contact, proof)).status, 410);
      assert.equal(sent.length, before + 1);
      if (address === sample.email) assert.equal(sent.at(-1).to, process.env.OWNER_EMAIL);
      else assertReceipt(sent.at(-1));
    } finally {
      failedRecipient = undefined;
    }
  }
});
test("Expiry and SMTP failure never mark unsent drafts as delivered", async () => {
  const proof = await issue();
  draft.verificationExpires = new Date(0);
  assert.equal((await request(contact, proof)).status, 410);
  const next = await issue();
  failMail = true;
  assert.equal((await request(contact, { step: "resend", id: next.id })).status, 503);
  assert.equal((await request(contact, next)).data.step, "delivered");
  assert.equal(draft.verified, true);
  assert.equal((await request(contact, sample)).status, 503);
  assert.equal(draft.verified, false);
  assert.equal(draft.verificationTokenHash, null);
  failMail = false;
});

test("Notification escapes visitor text and keeps reply routing separate from the message", async () => {
  const { sendContactNotification } = await import("../src/lib/mail.ts");
  await sendContactNotification({
    ...sample,
    name: "A & B",
    subject: "<Offer>",
    message: "One line\n<script>example</script>",
  });
  const mail = sent.at(-1);
  assert.equal(mail.replyTo, sample.email);
  assert.ok(mail.html.includes("A &amp; B"));
  assert.ok(mail.html.includes("&lt;Offer&gt;"));
  assert.ok(mail.html.includes("One line<br>&lt;script&gt;"));
  assert.ok(mail.text.includes("One line\n<script>example</script>"));
  assert.ok(!mail.subject.includes("Offer"));
});

// Optional browser integration uses the same in-memory database and intercepted mail.
if (process.env.CHECK_CONTACT_UI === "1") {
  test("The portfolio form can verify and recover through the real contact handler", async () => {
    delete process.env.CONTACT_PASSKEYS;
    const { checkContact } = await import("../scripts/check-contact.mjs");
    await checkContact({
      sample,
      handle: (body, method) => request(contact, body, method),
      latestCode: () => sent.at(-1).text.match(/is (\d{6})/)[1],
      expire: () => {
        draft.verificationExpires = new Date(0);
      },
      fail: (offline) => {
        failMail = offline;
      },
      delivered: () => {
        if (draft.verified) {
          assert.equal(draft.name, sample.name);
          assert.equal(draft.email, sample.email.toLowerCase());
          assert.equal(draft.message, sample.message);
        }
        return draft.verified;
      },
    });
  });
}
