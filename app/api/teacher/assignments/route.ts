import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Returns this teacher's actual subject+section pairings, so UIs can offer
// only valid combinations instead of letting a teacher pick a subject they
// don't teach in a section they don't teach it in. Returns an empty array
// for non-teacher roles (e.g. Admin), who get unrestricted pickers instead.
export async function GET() {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.user.role !== "TEACHER") return NextResponse.json({ assignments: [] });

  const teacher = await prisma.teacher.findUnique({ where: { userId: session.user.id! } });
  if (!teacher) return NextResponse.json({ assignments: [] });

  const assignments = await prisma.teacherSubjectAssignment.findMany({
    where: { teacherId: teacher.id },
    include: { subject: true, section: { include: { class: true } } },
  });

  return NextResponse.json({
    assignments: assignments.map((a) => ({
      subjectId: a.subjectId,
      subjectName: a.subject.name,
      sectionId: a.sectionId,
      sectionLabel: `${a.section.class.name} · ${a.section.name}`,
    })),
  });
}
