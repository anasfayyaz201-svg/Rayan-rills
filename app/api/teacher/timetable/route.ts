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
    include: { subjectAssignments: { select: { subjectId: true, sectionId: true } } },
  });
  if (!teacher) return NextResponse.json({ entries: [] });

  const sectionIds = [...new Set(teacher.subjectAssignments.map((a) => a.sectionId))];
  const subjectIds = [...new Set(teacher.subjectAssignments.map((a) => a.subjectId))];

  const entries = await prisma.timetableEntry.findMany({
    where: { sectionId: { in: sectionIds }, subjectId: { in: subjectIds } },
    include: { subject: true, section: { include: { class: true } } },
    orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
  });

  return NextResponse.json({ entries });
}
