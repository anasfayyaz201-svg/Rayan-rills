import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const createSchema = z.object({ subjectId: z.string(), sectionId: z.string() });

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: teacherId } = await params;
  const session = await auth();
  if (!session?.user || !["SUPER_ADMIN", "ADMIN"].includes(session.user.role as string)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const teacher = await prisma.teacher.findUnique({ where: { id: teacherId } });
  if (!teacher) return NextResponse.json({ error: "Teacher not found." }, { status: 404 });

  const existing = await prisma.teacherSubjectAssignment.findFirst({
    where: { teacherId, subjectId: parsed.data.subjectId, sectionId: parsed.data.sectionId },
  });
  if (existing) {
    return NextResponse.json({ error: "This teacher is already assigned to that subject/section." }, { status: 409 });
  }

  const assignment = await prisma.teacherSubjectAssignment.create({
    data: { teacherId, subjectId: parsed.data.subjectId, sectionId: parsed.data.sectionId },
  });

  await prisma.auditLog.create({
    data: {
      actorId: session.user.id!,
      action: "ADD_TEACHER_ASSIGNMENT",
      entityType: "TeacherSubjectAssignment",
      entityId: assignment.id,
      metadata: { teacherId, subjectId: parsed.data.subjectId, sectionId: parsed.data.sectionId },
    },
  });

  return NextResponse.json({ assignment }, { status: 201 });
}
