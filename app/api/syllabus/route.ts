import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const items = await prisma.syllabusItem.findMany({
    include: { subject: true },
    orderBy: { plannedDate: "asc" },
  });
  return NextResponse.json({ items });
}

const createSchema = z.object({
  subjectId: z.string(),
  title: z.string().min(1),
  description: z.string().optional(),
  plannedDate: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !["SUPER_ADMIN", "ADMIN", "TEACHER"].includes(session.user.role as string)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  if (session.user.role === "TEACHER") {
    const teacher = await prisma.teacher.findUnique({ where: { userId: session.user.id! } });
    const teachesSubject =
      teacher &&
      (await prisma.teacherSubjectAssignment.findFirst({
        where: { teacherId: teacher.id, subjectId: parsed.data.subjectId },
      }));
    if (!teachesSubject) {
      return NextResponse.json({ error: "You don't teach this subject." }, { status: 403 });
    }
  }

  const item = await prisma.syllabusItem.create({
    data: {
      subjectId: parsed.data.subjectId,
      title: parsed.data.title,
      description: parsed.data.description,
      plannedDate: parsed.data.plannedDate ? new Date(parsed.data.plannedDate) : undefined,
    },
  });
  return NextResponse.json({ item }, { status: 201 });
}
