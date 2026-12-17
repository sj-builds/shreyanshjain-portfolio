ALTER TABLE "Message" ADD COLUMN "approvalChallenge" TEXT,
  ADD COLUMN "approvalExpires" TIMESTAMP(3),
  ADD COLUMN "approvalAttempts" INTEGER NOT NULL DEFAULT 0;

CREATE INDEX "Message_verificationExpires_idx" ON "Message"("verificationExpires");

CREATE TABLE "ContactPasskey" (
    "emailHash" TEXT NOT NULL PRIMARY KEY,
    "credentialId" TEXT NOT NULL,
    "publicKey" TEXT NOT NULL,
    "counter" BIGINT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX "ContactPasskey_credentialId_key" ON "ContactPasskey"("credentialId");
