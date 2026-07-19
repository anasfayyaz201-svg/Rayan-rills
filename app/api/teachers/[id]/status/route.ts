import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const schema = z.object({ status: z.enum(["ACTIVE", "SUSPENDED", "ARCHIVED"]) });

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user || !["SUPER_ADMIN", "ADMIN"].includes(session.user.role as string)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const teacher = await prisma.teacher.findUnique({ where: { id } });
  if (!teacher) return NextResponse.json({ error: "Teacher not found." }, { status: 404 });

  await prisma.$transaction([
    prisma.teacher.update({ where: { id }, data: { status: parsed.data.status } }),
    prisma.user.update({ where: { id: teacher.userId }, data: { status: parsed.data.status } }),
    prisma.auditLog.create({
      data: {
        actorId: session.user.id!,
        action: "CHANGE_STATUS",
        entityType: "Teacher",
        entityId: id,
        metadata: { status: parsed.data.status },
      },
    }),
  ]);

  return NextResponse.json({ success: true });
}
