import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Teachers only see the sections they're actually assigned to teach —
  // this feeds the Attendance and Exams pickers, so a teacher who teaches
  // Grade 9-A shouldn't be able to mark attendance for, or assign a quiz
  // to, Grade 10-B. Admins/Super Admins see every section in the school.
  let sectionIds: string[] | undefined;
  if (session.user.role === "TEACHER") {
    const teacher = await prisma.teacher.findUnique({
      where: { userId: session.user.id! },
      include: { subjectAssignments: { select: { sectionId: true } } },
    });
    sectionIds = [...new Set(teacher?.subjectAssignments.map((a) => a.sectionId) ?? [])];
  }

  const sections = await prisma.section.findMany({
    where: sectionIds ? { id: { in: sectionIds } } : undefined,
    include: { class: true },
    orderBy: [{ class: { name: "asc" } }, { name: "asc" }],
  });

  return NextResponse.json({ sections });
}
