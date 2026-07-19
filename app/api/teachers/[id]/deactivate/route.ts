import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user || !["SUPER_ADMIN", "ADMIN"].includes(session.user.role as string)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const teacher = await prisma.teacher.findUnique({ where: { id } });
  if (!teacher) return NextResponse.json({ error: "Teacher not found." }, { status: 404 });

  await prisma.$transaction([
    prisma.teacher.update({ where: { id }, data: { status: "ARCHIVED" } }),
    prisma.user.update({ where: { id: teacher.userId }, data: { status: "ARCHIVED" } }),
    prisma.auditLog.create({
      data: {
        actorId: session.user.id!,
        action: "DEACTIVATE_TEACHER",
        entityType: "Teacher",
        entityId: id,
        metadata: {},
      },
    }),
  ]);

  return NextResponse.json({ success: true });
}
