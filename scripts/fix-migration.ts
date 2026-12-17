import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  await prisma.$executeRawUnsafe(`
    DELETE FROM "_prisma_migrations"
    WHERE migration_name = '000_init'
  `);

  process.stdout.write("Migration record removed\n");
}

main().finally(() => prisma.$disconnect());
