import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const withdrawSchema = z.object({ reason: z.string().min(1) });

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user || !["SUPER_ADMIN", "ADMIN"].includes(session.user.role as string)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const parsed = withdrawSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const student = await prisma.student.findUnique({ where: { id }, include: { user: true } });
  if (!student) return NextResponse.json({ error: "Student not found." }, { status: 404 });

  await prisma.$transaction(async (tx) => {
    await tx.student.update({ where: { id }, data: { status: "ARCHIVED" } });
    await tx.user.update({ where: { id: student.userId }, data: { status: "ARCHIVED" } });
    await tx.auditLog.create({
      data: {
        actorId: session.user!.id!,
        action: "WITHDRAW_STUDENT",
        entityType: "Student",
        entityId: id,
        metadata: { reason: parsed.data.reason },
      },
    });
  });

  return NextResponse.json({ success: true });
}
