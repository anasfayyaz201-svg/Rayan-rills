import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const patchSchema = z.object({ isCompleted: z.boolean() });

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user || !["SUPER_ADMIN", "ADMIN", "TEACHER"].includes(session.user.role as string)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const parsed = patchSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const existing = await prisma.syllabusItem.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Syllabus item not found." }, { status: 404 });

  if (session.user.role === "TEACHER") {
    const teacher = await prisma.teacher.findUnique({ where: { userId: session.user.id! } });
    const teachesSubject =
      teacher &&
      (await prisma.teacherSubjectAssignment.findFirst({
        where: { teacherId: teacher.id, subjectId: existing.subjectId },
      }));
    if (!teachesSubject) {
      return NextResponse.json({ error: "You don't teach this subject." }, { status: 403 });
    }
  }

  const item = await prisma.syllabusItem.update({
    where: { id },
    data: {
      isCompleted: parsed.data.isCompleted,
      completedDate: parsed.data.isCompleted ? new Date() : null,
    },
  });
  return NextResponse.json({ item });
}
