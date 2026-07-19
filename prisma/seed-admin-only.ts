import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding admin accounts only...");
  const passwordHash = await bcrypt.hash("Password123!", 12);

  const superAdminUser = await prisma.user.upsert({
    where: { email: "superadmin@ledger.school" },
    update: {},
    create: {
      email: "superadmin@ledger.school",
      passwordHash,
      role: "SUPER_ADMIN",
      superAdmin: { create: { name: "Aisha Khan" } },
    },
  });

  await prisma.user.upsert({
    where: { email: "admin@ledger.school" },
    update: {},
    create: {
      email: "admin@ledger.school",
      passwordHash,
      role: "ADMIN",
      admin: { create: { name: "Zainab Farooq", createdBy: superAdminUser.id } },
    },
  });

  console.log("Done.");
  console.log("Login credentials (password: Password123!):");
  console.log("  Super Admin: superadmin@ledger.school");
  console.log("  Admin:       admin@ledger.school");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
