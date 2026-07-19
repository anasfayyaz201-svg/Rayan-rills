import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Lists the parents of students in sections this teacher actually teaches —
// so a teacher can only start conversations about their own students,
// never browse the whole school's parent list.
export async function GET() {
  const session = await auth();
  if (!session?.user || session.user.role !== "TEACHER") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const teacher = await prisma.teacher.findUnique({
    where: { userId: session.user.id! },
    include: { subjectAssignments: { select: { sectionId: true } } },
  });
  if (!teacher) return NextResponse.json({ parents: [] });

  const sectionIds = [...new Set(teacher.subjectAssignments.map((a) => a.sectionId))];
  const students = await prisma.student.findMany({
    where: { sectionId: { in: sectionIds } },
    include: { parentLinks: { include: { parent: true } } },
  });

  const parentMap = new Map<string, { id: string; name: string; studentName: string }>();
  for (const student of students) {
    for (const link of student.parentLinks) {
      parentMap.set(link.parent.id, {
        id: link.parent.id,
        name: link.parent.name,
        studentName: student.name,
      });
    }
  }

  return NextResponse.json({ parents: Array.from(parentMap.values()) });
}
