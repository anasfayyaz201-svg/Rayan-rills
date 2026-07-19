import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const gradeSchema = z.object({
  score: z.number().min(0).optional(),
  absent: z.boolean().optional(),
  remarks: z.string().optional(),
  reason: z.string().optional(), // required only when re-grading an already-graded submission
}).refine((data) => data.absent || data.score !== undefined, {
  message: "Either a score or absent must be provided.",
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await auth();

  const allowedRoles = ["TEACHER", "SUPER_ADMIN", "ADMIN"];
  if (!session?.user || !allowedRoles.includes(session.user.role as string)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = gradeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { score, absent, remarks, reason } = parsed.data;

  const submission = await prisma.submission.findUnique({
    where: { id },
    include: {
      assessment: { include: { subject: true } },
    },
  });
  if (!submission) {
    return NextResponse.json({ error: "Submission not found" }, { status: 404 });
  }

  if (!absent && score !== undefined && score > submission.assessment.maxScore) {
    return NextResponse.json(
      { error: `Score cannot exceed max score of ${submission.assessment.maxScore}` },
      { status: 400 }
    );
  }

  const isAdmin = ["SUPER_ADMIN", "ADMIN"].includes(session.user.role as string);

  // Confirm this teacher actually teaches this subject (prevents cross-subject grading).
  // Admins bypass this check since they can correct/grade anything.
  let teacherProfile = await prisma.teacher.findUnique({
    where: { userId: session.user.id },
    include: { subjectAssignments: true },
  });

  if (!isAdmin) {
    const ownsSubject = teacherProfile?.subjectAssignments.some(
      (a) => a.subjectId === submission.assessment.subjectId
    );
    if (!teacherProfile || !ownsSubject) {
      return NextResponse.json(
        { error: "You are not assigned to this subject" },
        { status: 403 }
      );
    }
  } else if (!teacherProfile) {
    // Admin has no teacher profile of their own — attribute the grading action
    // to any existing teacher record so gradedById (a required Teacher FK) has a value.
    teacherProfile = await prisma.teacher.findFirst({ include: { subjectAssignments: true } });
    if (!teacherProfile) {
      return NextResponse.json(
        { error: "No teacher record exists in the system yet to attribute grading to." },
        { status: 400 }
      );
    }
  }

  const isRegrade = submission.status === "GRADED" || submission.status === "MISSING";

  const result = await prisma.$transaction(async (tx) => {
    if (isRegrade) {
      await tx.gradeHistory.create({
        data: {
          submissionId: submission.id,
          oldScore: submission.score,
          newScore: absent ? null : score,
          changedById: session.user!.id!,
          reason: reason ?? "No reason provided",
        },
      });
    }

    const updated = await tx.submission.update({
      where: { id },
      data: absent
        ? {
            score: null,
            remarks: remarks ?? "Absent",
            status: "MISSING",
            gradedById: teacherProfile.id,
            gradedAt: new Date(),
          }
        : {
            score,
            remarks,
            status: "GRADED",
            gradedById: teacherProfile.id,
            gradedAt: new Date(),
          },
    });

    await tx.auditLog.create({
      data: {
        actorId: session.user!.id!,
        action: isRegrade ? "REGRADE_SUBMISSION" : absent ? "MARK_ABSENT" : "GRADE_SUBMISSION",
        entityType: "Submission",
        entityId: id,
        metadata: absent ? { absent: true } : { score, remarks },
      },
    });

    // Notify student
    const student = await tx.student.findUnique({ where: { id: submission.studentId } });
    if (student) {
      await tx.notification.create({
        data: {
          userId: student.userId,
          title: absent ? "Marked Absent" : "Grade Posted",
          body: absent
            ? `You were marked absent for the ${submission.assessment.subject.name} assessment.`
            : `Your ${submission.assessment.subject.name} assessment has been graded.`,
          link: `/dashboard/student/exams`,
        },
      });
    }

    return updated;
  });

  return NextResponse.json({ submission: result });
}
