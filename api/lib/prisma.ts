import "dotenv/config";

import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";

/*
|--------------------------------------------------------------------------
| Global Prisma Cache
|--------------------------------------------------------------------------
| Prevents creating multiple Prisma connections during development reloads
|--------------------------------------------------------------------------
*/

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;

  adapter?: PrismaNeon;
};

/*
|--------------------------------------------------------------------------
| Environment Validation
|--------------------------------------------------------------------------
*/

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is missing");
}

/*
|--------------------------------------------------------------------------
| Neon Adapter
|--------------------------------------------------------------------------
*/

const adapter =
  globalForPrisma.adapter ??
  new PrismaNeon({
    connectionString: process.env.DATABASE_URL,
  });

/*
|--------------------------------------------------------------------------
| Prisma Client
|--------------------------------------------------------------------------
*/

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter,
    // The existing inbox predates the additive passkey migration. Do not
    // read its new columns on any route until the server flag is enabled.
    omit:
      process.env.CONTACT_PASSKEYS === "on"
        ? {}
        : {
            message: { approvalAttempts: true, approvalChallenge: true, approvalExpires: true },
          },

    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

/*
|--------------------------------------------------------------------------
| Development Hot Reload Protection
|--------------------------------------------------------------------------
*/

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;

  globalForPrisma.adapter = adapter;
}
