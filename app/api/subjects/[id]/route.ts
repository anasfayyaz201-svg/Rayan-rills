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

  // Safety check: don't allow deleting a subject that's already wired into
  // timetables, teacher assignments, homework, syllabus, or assessments —
  // that would silently orphan real records.
  const [assignments, timetable, homework, syllabus, assessments] = await Promise.all([
    prisma.teacherSubjectAssignment.count({ where: { subjectId: id } }),
    prisma.timetableEntry.count({ where: { subjectId: id } }),
    prisma.homework.count({ where: { subjectId: id } }),
    prisma.syllabusItem.count({ where: { subjectId: id } }),
    prisma.assessment.count({ where: { subjectId: id } }),
  ]);

  const inUse = assignments + timetable + homework + syllabus + assessments;
  if (inUse > 0) {
    return NextResponse.json(
      {
        error: `This subject is already in use (${assignments} teacher assignment(s), ${timetable} timetable period(s), ${homework} homework item(s), ${syllabus} syllabus topic(s), ${assessments} assessment(s)). Remove those first.`,
      },
      { status: 409 }
    );
  }

  await prisma.subject.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
