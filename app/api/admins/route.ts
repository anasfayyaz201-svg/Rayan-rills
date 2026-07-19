import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Only Super Admin can create/list plain Admin accounts — a regular Admin
// should not be able to create more Admins for themselves.
export async function GET() {
  const session = await auth();
  if (!session?.user || session.user.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const admins = await prisma.admin.findMany({
    include: { user: { select: { email: true, status: true } } },
    orderBy: { name: "asc" },
  });
  return NextResponse.json({ admins });
}

const createSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
});

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const { name, email, password } = parsed.data;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return NextResponse.json({ error: "Email already in use." }, { status: 409 });

  const passwordHash = await bcrypt.hash(password, 12);

  const admin = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email,
        passwordHash,
        role: "ADMIN",
        admin: {
          create: { name, createdBy: session.user!.id! },
        },
      },
      include: { admin: true },
    });

    await tx.auditLog.create({
      data: {
        actorId: session.user!.id!,
        action: "CREATE_ADMIN",
        entityType: "Admin",
        entityId: user.admin!.id,
        metadata: { name, email },
      },
    });

    return user.admin;
  });

  return NextResponse.json({ admin }, { status: 201 });
}
