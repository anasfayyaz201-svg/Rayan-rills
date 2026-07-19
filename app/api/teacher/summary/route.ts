import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (!session?.user || session.user.role !== "TEACHER") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const teacher = await prisma.teacher.findUnique({
    where: { userId: session.user.id! },
    include: { subjectAssignments: { include: { section: true, subject: true } } },
  });
  if (!teacher) {
    return NextResponse.json({ sections: 0, students: 0, pendingGrading: 0, assignments: [] });
  }

  const sectionIds = [...new Set(teacher.subjectAssignments.map((a) => a.sectionId))];
  const studentCount = await prisma.student.count({ where: { sectionId: { in: sectionIds } } });

  // This app's assessments are in-person (no online submission step), so
  // every submission starts as NOT_SUBMITTED and stays there until a teacher
  // grades it. SUBMITTED/LATE are never actually reached in that workflow —
  // counting those would always show 0 pending grading, even with a stack
  // of ungraded quizzes waiting.
  const pendingGrading = await prisma.submission.count({
    where: {
      assessment: { createdById: teacher.id },
      status: "NOT_SUBMITTED",
    },
  });

  return NextResponse.json({
    sections: sectionIds.length,
    students: studentCount,
    pendingGrading,
    assignments: teacher.subjectAssignments.map((a) => ({
      subject: a.subject.name,
      section: `${a.section.name}`,
    })),
  });
}
