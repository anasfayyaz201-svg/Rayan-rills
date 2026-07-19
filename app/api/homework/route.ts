import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Teachers only see homework for sections they actually teach.
  // Admins/Super Admins see everything.
  let sectionFilter: { sectionId: { in: string[] } } | undefined;
  if (session.user.role === "TEACHER") {
    const teacher = await prisma.teacher.findUnique({
      where: { userId: session.user.id! },
      include: { subjectAssignments: { select: { sectionId: true } } },
    });
    const sectionIds = [...new Set(teacher?.subjectAssignments.map((a) => a.sectionId) ?? [])];
    sectionFilter = { sectionId: { in: sectionIds } };
  }

  const homework = await prisma.homework.findMany({
    where: sectionFilter,
    include: { subject: true, teacher: true, section: { include: { class: true } } },
    orderBy: { dueDate: "asc" },
  });
  return NextResponse.json({ homework });
}

const createSchema = z.object({
  subjectId: z.string(),
  sectionId: z.string(),
  title: z.string().min(1),
  description: z.string().optional(),
  dueDate: z.string(),
});

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !["SUPER_ADMIN", "ADMIN", "TEACHER"].includes(session.user.role as string)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const isAdmin = ["SUPER_ADMIN", "ADMIN"].includes(session.user.role as string);
  let teacher = await prisma.teacher.findUnique({ where: { userId: session.user.id! } });

  if (!isAdmin && !teacher) {
    // A logged-in Teacher account should always have a Teacher profile — if
    // it doesn't, something's wrong upstream. Fail loudly rather than
    // silently attributing this homework to some other random teacher.
    return NextResponse.json({ error: "No teacher profile found for your account." }, { status: 400 });
  }

  // Confirm the assigning teacher actually teaches this subject in this
  // section — prevents assigning homework for a class you don't teach.
  if (!isAdmin) {
    const ownsAssignment = await prisma.teacherSubjectAssignment.findFirst({
      where: { teacherId: teacher!.id, subjectId: parsed.data.subjectId, sectionId: parsed.data.sectionId },
    });
    if (!ownsAssignment) {
      return NextResponse.json(
        { error: "You don't teach this subject in this section." },
        { status: 403 }
      );
    }
  } else if (!teacher) {
    // Admin has no teacher profile of their own — attribute to any existing
    // teacher so the required teacherId FK has a value.
    teacher = await prisma.teacher.findFirst();
    if (!teacher) return NextResponse.json({ error: "No teacher record exists in the system yet." }, { status: 400 });
  }

  const homework = await prisma.homework.create({
    data: {
      subjectId: parsed.data.subjectId,
      sectionId: parsed.data.sectionId,
      title: parsed.data.title,
      description: parsed.data.description,
      dueDate: new Date(parsed.data.dueDate),
      teacherId: teacher!.id,
    },
  });
  return NextResponse.json({ homework }, { status: 201 });
}
