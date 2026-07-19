import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user || !["SUPER_ADMIN", "ADMIN"].includes(session.user.role as string)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const existing = await prisma.teacherSubjectAssignment.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Assignment not found." }, { status: 404 });

  await prisma.teacherSubjectAssignment.delete({ where: { id } });

  await prisma.auditLog.create({
    data: {
      actorId: session.user.id!,
      action: "REMOVE_TEACHER_ASSIGNMENT",
      entityType: "TeacherSubjectAssignment",
      entityId: id,
      metadata: { teacherId: existing.teacherId, subjectId: existing.subjectId, sectionId: existing.sectionId },
    },
  });

  return NextResponse.json({ success: true });
}
