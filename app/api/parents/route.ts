import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (!session?.user || !["SUPER_ADMIN", "ADMIN"].includes(session.user.role as string)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const parents = await prisma.parent.findMany({
    include: {
      user: { select: { email: true, status: true } },
      studentLinks: { include: { student: true } },
    },
    orderBy: { name: "asc" },
  });
  return NextResponse.json({ parents });
}

const createSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  phone: z.string().optional(),
  password: z.string().min(8),
  studentLinks: z.array(z.object({ studentId: z.string(), relation: z.string() })).min(1),
});

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !["SUPER_ADMIN", "ADMIN"].includes(session.user.role as string)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const { name, email, phone, password, studentLinks } = parsed.data;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return NextResponse.json({ error: "Email already in use." }, { status: 409 });

  const passwordHash = await bcrypt.hash(password, 12);

  const parent = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email,
        passwordHash,
        role: "PARENT",
        parent: { create: { name, phone } },
      },
      include: { parent: true },
    });

    for (const link of studentLinks) {
      await tx.parentStudentLink.create({
        data: { parentId: user.parent!.id, studentId: link.studentId, relation: link.relation },
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: session.user!.id!,
        action: "CREATE_PARENT",
        entityType: "Parent",
        entityId: user.parent!.id,
        metadata: { name, childCount: studentLinks.length },
      },
    });

    return user.parent;
  });

  return NextResponse.json({ parent }, { status: 201 });
}
