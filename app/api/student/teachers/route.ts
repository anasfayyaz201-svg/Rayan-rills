import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Lists only the teachers who actually teach this student's own section —
// a student should never be able to message a teacher they've never had.
export async function GET() {
  const session = await auth();
  if (!session?.user || session.user.role !== "STUDENT") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const student = await prisma.student.findUnique({ where: { userId: session.user.id! } });
  if (!student) return NextResponse.json({ teachers: [] });

  const assignments = await prisma.teacherSubjectAssignment.findMany({
    where: { sectionId: student.sectionId },
    include: { teacher: true, subject: true },
  });

  const teacherMap = new Map<string, { id: string; name: string; subjects: string[] }>();
  for (const a of assignments) {
    const existing = teacherMap.get(a.teacher.id);
    if (existing) {
      existing.subjects.push(a.subject.name);
    } else {
      teacherMap.set(a.teacher.id, { id: a.teacher.id, name: a.teacher.name, subjects: [a.subject.name] });
    }
  }

  return NextResponse.json({ teachers: Array.from(teacherMap.values()) });
}
