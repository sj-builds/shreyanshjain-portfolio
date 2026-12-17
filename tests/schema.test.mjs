// Compile the SQL with a local recording adapter. No database is contacted.
import { test } from "node:test";
import assert from "node:assert/strict";
import { PrismaNeon } from "@prisma/adapter-neon";

test("Production inbox SQL avoids optional columns until passkeys are enabled", async () => {
  process.env.DATABASE_URL = "postgresql://localhost/test";
  delete process.env.CONTACT_PASSKEYS;
  const sql = [];
  const connect = PrismaNeon.prototype.connect;
  PrismaNeon.prototype.connect = async () => ({
    provider: "postgres",
    adapterName: "fixture",
    async queryRaw(query) {
      sql.push(query.sql);
      return { rows: [], columnNames: [], columnTypes: [] };
    },
    async executeRaw(query) {
      sql.push(query.sql);
      return 1;
    },
    async startTransaction() {
      return {
        ...this,
        options: { usePhantomQuery: true },
        async commit() {},
        async rollback() {},
      };
    },
    dispose() {},
  });
  const { prisma } = await import("../api/lib/prisma.ts");
  try {
    await prisma.message.create({
      data: { name: "Fixture", email: "visitor@example.invalid", message: "Example message" },
    });
    await prisma.message.findFirst({ where: { verified: false } });
    await prisma.message.updateMany({ where: { id: "fixture" }, data: { verified: true } });
    assert.match(sql.join(" "), /INSERT INTO/);
    assert.match(sql.join(" "), /SELECT /);
    assert.match(sql.join(" "), /UPDATE /);
    assert.doesNotMatch(sql.join(" "), /approval|ContactPasskey/);
  } finally {
    await prisma.$disconnect();
    PrismaNeon.prototype.connect = connect;
  }
});
