import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const sectionId = searchParams.get("sectionId");
  const type = searchParams.get("type");

  // Teachers only see assessments they created themselves. Admins/Super
  // Admins see everything (needed for the datesheet builder, which spans
  // every teacher's exams for a given class).
  const where: Record<string, unknown> = {};
  if (session.user.role === "TEACHER") {
    const teacher = await prisma.teacher.findUnique({ where: { userId: session.user.id! } });
    if (!teacher) return NextResponse.json({ assessments: [] });
    where.createdById = teacher.id;
  }
  if (sectionId) where.sectionId = sectionId;
  if (type) where.type = type;

  const assessments = await prisma.assessment.findMany({
    where,
    include: {
      subject: true,
      createdBy: true,
      section: { include: { class: true } },
      submissions: { select: { status: true } },
    },
    orderBy: [{ datesheetDate: "asc" }, { createdAt: "desc" }],
  });
  return NextResponse.json({ assessments });
}

const createSchema = z.object({
  title: z.string().min(1),
  type: z.enum(["QUIZ", "EXAM", "ASSIGNMENT"]),
  subjectId: z.string(),
  sectionId: z.string(),
  maxScore: z.number().positive(),
  scheduledAt: z.string().optional(),
  durationMins: z.number().optional(),
  datesheetDate: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !["SUPER_ADMIN", "ADMIN", "TEACHER"].includes(session.user.role as string)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const { sectionId, ...data } = parsed.data;

  const isAdmin = ["SUPER_ADMIN", "ADMIN"].includes(session.user.role as string);
  let teacherId: string;

  if (isAdmin) {
    // Admin/Super Admin building a datesheet doesn't "own" the class
    // themselves — resolve whichever teacher is actually assigned to teach
    // this subject in this section, so grading correctly lands with them.
    const assignment = await prisma.teacherSubjectAssignment.findFirst({
      where: { subjectId: data.subjectId, sectionId },
      include: { teacher: true },
    });
    if (!assignment) {
      return NextResponse.json(
        { error: "No teacher is assigned to teach this subject in this section yet. Assign one under Teachers first." },
        { status: 400 }
      );
    }
    teacherId = assignment.teacherId;
  } else {
    const teacher = await prisma.teacher.findUnique({ where: { userId: session.user.id! } });
    if (!teacher) {
      return NextResponse.json({ error: "No teacher profile found for your account." }, { status: 400 });
    }
    const ownsAssignment = await prisma.teacherSubjectAssignment.findFirst({
      where: { teacherId: teacher.id, subjectId: data.subjectId, sectionId },
    });
    if (!ownsAssignment) {
      return NextResponse.json(
        { error: "You don't teach this subject in this section." },
        { status: 403 }
      );
    }
    teacherId = teacher.id;
  }

  const students = await prisma.student.findMany({ where: { sectionId, status: "ACTIVE" }, select: { id: true } });

  const assessment = await prisma.$transaction(async (tx) => {
    const created = await tx.assessment.create({
      data: {
        title: data.title,
        type: data.type,
        subjectId: data.subjectId,
        sectionId,
        maxScore: data.maxScore,
        scheduledAt: data.scheduledAt ? new Date(data.scheduledAt) : undefined,
        durationMins: data.durationMins,
        datesheetDate: data.datesheetDate ? new Date(data.datesheetDate) : undefined,
        createdById: teacherId,
      },
    });

    // Pre-create a NOT_SUBMITTED submission row per student so grading has something to work against
    if (students.length > 0) {
      await tx.submission.createMany({
        data: students.map((s) => ({ assessmentId: created.id, studentId: s.id })),
      });
    }

    return created;
  });

  return NextResponse.json({ assessment }, { status: 201 });
}
