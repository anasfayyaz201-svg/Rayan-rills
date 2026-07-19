import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const assessment = await prisma.assessment.findUnique({
    where: { id },
    include: {
      subject: true,
      section: { include: { class: true } },
      submissions: {
        include: { student: true },
        orderBy: { student: { rollNumber: "asc" } },
      },
    },
  });
  if (!assessment) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ assessment });
}

// Full edit — admin/super admin only, used by the datesheet builder to
// adjust date, time, subject, or max score on an existing exam row.
const patchSchema = z.object({
  title: z.string().min(1).optional(),
  subjectId: z.string().optional(),
  maxScore: z.number().positive().optional(),
  durationMins: z.number().optional(),
  datesheetDate: z.string().optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user || !["SUPER_ADMIN", "ADMIN"].includes(session.user.role as string)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const parsed = patchSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const existing = await prisma.assessment.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Assessment not found." }, { status: 404 });

  // If the subject is changing, re-resolve which teacher should be
  // attributed as the grader for this section+subject combination.
  let createdById: string | undefined;
  if (parsed.data.subjectId && parsed.data.subjectId !== existing.subjectId) {
    const assignment = await prisma.teacherSubjectAssignment.findFirst({
      where: { subjectId: parsed.data.subjectId, sectionId: existing.sectionId },
    });
    if (!assignment) {
      return NextResponse.json(
        { error: "No teacher is assigned to teach that subject in this section yet." },
        { status: 400 }
      );
    }
    createdById = assignment.teacherId;
  }

  const assessment = await prisma.assessment.update({
    where: { id },
    data: {
      title: parsed.data.title,
      subjectId: parsed.data.subjectId,
      maxScore: parsed.data.maxScore,
      durationMins: parsed.data.durationMins,
      datesheetDate: parsed.data.datesheetDate ? new Date(parsed.data.datesheetDate) : undefined,
      createdById,
    },
  });
  return NextResponse.json({ assessment });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user || !["SUPER_ADMIN", "ADMIN"].includes(session.user.role as string)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await prisma.$transaction([
    prisma.gradeHistory.deleteMany({ where: { submission: { assessmentId: id } } }),
    prisma.submission.deleteMany({ where: { assessmentId: id } }),
    prisma.assessment.delete({ where: { id } }),
  ]);

  return NextResponse.json({ success: true });
}
