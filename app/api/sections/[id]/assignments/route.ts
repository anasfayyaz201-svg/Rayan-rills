import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Returns which subjects (and which teacher teaches each) are actually
// taught in this section — used by the datesheet builder so admins can only
// schedule an exam for a subject that has a real teacher assigned to grade it.
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: sectionId } = await params;
  const session = await auth();
  if (!session?.user || !["SUPER_ADMIN", "ADMIN"].includes(session.user.role as string)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const assignments = await prisma.teacherSubjectAssignment.findMany({
    where: { sectionId },
    include: { subject: true, teacher: true },
  });

  return NextResponse.json({
    assignments: assignments.map((a) => ({
      subjectId: a.subjectId,
      subjectName: a.subject.name,
      teacherName: a.teacher.name,
    })),
  });
}
