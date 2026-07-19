import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const role = session.user.role as string;

  if (["SUPER_ADMIN", "ADMIN"].includes(role)) {
    const threads = await prisma.chatThread.findMany({
      where: { type: "ADMIN_TEACHER" },
      include: {
        participants: { include: { teacher: true } },
        messages: { orderBy: { sentAt: "desc" }, take: 1 },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ threads });
  }

  if (role === "TEACHER") {
    const teacher = await prisma.teacher.findUnique({ where: { userId: session.user.id! } });
    if (!teacher) return NextResponse.json({ threads: [] });

    const threads = await prisma.chatThread.findMany({
      where: { participants: { some: { teacherId: teacher.id } } },
      include: {
        participants: { include: { teacher: true, parent: true, student: true } },
        messages: { orderBy: { sentAt: "desc" }, take: 1 },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ threads });
  }

  if (role === "PARENT") {
    const parent = await prisma.parent.findUnique({ where: { userId: session.user.id! } });
    if (!parent) return NextResponse.json({ threads: [] });

    const threads = await prisma.chatThread.findMany({
      where: { participants: { some: { parentId: parent.id } } },
      include: {
        participants: { include: { teacher: true } },
        messages: { orderBy: { sentAt: "desc" }, take: 1 },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ threads });
  }

  if (role === "STUDENT") {
    const student = await prisma.student.findUnique({ where: { userId: session.user.id! } });
    if (!student) return NextResponse.json({ threads: [] });

    const threads = await prisma.chatThread.findMany({
      where: { participants: { some: { studentId: student.id } } },
      include: {
        participants: { include: { teacher: true } },
        messages: { orderBy: { sentAt: "desc" }, take: 1 },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ threads });
  }

  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

const createSchema = z.object({
  teacherId: z.string().optional(),
  parentId: z.string().optional(),
  target: z.enum(["ADMIN", "PARENT"]).optional(),
});

export async function POST(req: NextRequest) {
  const session = await auth();
  const role = session?.user?.role as string | undefined;
  if (!session?.user || !["SUPER_ADMIN", "ADMIN", "PARENT", "TEACHER", "STUDENT"].includes(role ?? "")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  if (role === "STUDENT") {
    if (!parsed.data.teacherId) {
      return NextResponse.json({ error: "teacherId is required." }, { status: 400 });
    }
    const student = await prisma.student.findUnique({ where: { userId: session.user.id! } });
    if (!student) return NextResponse.json({ error: "Student profile not found." }, { status: 400 });

    // Only allow messaging a teacher who actually teaches this student's section.
    const validAssignment = await prisma.teacherSubjectAssignment.findFirst({
      where: { teacherId: parsed.data.teacherId, sectionId: student.sectionId },
    });
    if (!validAssignment) {
      return NextResponse.json(
        { error: "This teacher doesn't teach your class." },
        { status: 403 }
      );
    }

    const existing = await prisma.chatThread.findFirst({
      where: {
        type: "TEACHER_STUDENT",
        participants: { some: { studentId: student.id } },
        AND: { participants: { some: { teacherId: parsed.data.teacherId } } },
      },
    });
    if (existing) return NextResponse.json({ thread: existing });

    const thread = await prisma.chatThread.create({
      data: {
        type: "TEACHER_STUDENT",
        participants: {
          create: [{ studentId: student.id }, { teacherId: parsed.data.teacherId }],
        },
      },
    });
    return NextResponse.json({ thread }, { status: 201 });
  }

  if (role === "PARENT") {
    if (!parsed.data.teacherId) {
      return NextResponse.json({ error: "teacherId is required." }, { status: 400 });
    }
    const parent = await prisma.parent.findUnique({ where: { userId: session.user.id! } });
    if (!parent) return NextResponse.json({ error: "Parent profile not found." }, { status: 400 });

    const existing = await prisma.chatThread.findFirst({
      where: {
        type: "TEACHER_PARENT",
        participants: { some: { parentId: parent.id } },
        AND: { participants: { some: { teacherId: parsed.data.teacherId } } },
      },
    });
    if (existing) return NextResponse.json({ thread: existing });

    const thread = await prisma.chatThread.create({
      data: {
        type: "TEACHER_PARENT",
        participants: {
          create: [{ parentId: parent.id }, { teacherId: parsed.data.teacherId }],
        },
      },
    });
    return NextResponse.json({ thread }, { status: 201 });
  }

  if (role === "TEACHER") {
    const teacher = await prisma.teacher.findUnique({ where: { userId: session.user.id! } });
    if (!teacher) return NextResponse.json({ error: "Teacher profile not found." }, { status: 400 });

    if (parsed.data.target === "ADMIN") {
      const existing = await prisma.chatThread.findFirst({
        where: { type: "ADMIN_TEACHER", participants: { some: { teacherId: teacher.id } } },
      });
      if (existing) return NextResponse.json({ thread: existing });

      const thread = await prisma.chatThread.create({
        data: { type: "ADMIN_TEACHER", participants: { create: { teacherId: teacher.id } } },
      });
      return NextResponse.json({ thread }, { status: 201 });
    }

    if (!parsed.data.parentId) {
      return NextResponse.json({ error: "parentId is required." }, { status: 400 });
    }

    // Only allow messaging a parent of a student this teacher actually teaches.
    const sectionIds = (
      await prisma.teacherSubjectAssignment.findMany({
        where: { teacherId: teacher.id },
        select: { sectionId: true },
      })
    ).map((a) => a.sectionId);
    const validLink = await prisma.parentStudentLink.findFirst({
      where: { parentId: parsed.data.parentId, student: { sectionId: { in: sectionIds } } },
    });
    if (!validLink) {
      return NextResponse.json(
        { error: "This parent isn't linked to any student you teach." },
        { status: 403 }
      );
    }

    const existing = await prisma.chatThread.findFirst({
      where: {
        type: "TEACHER_PARENT",
        participants: { some: { teacherId: teacher.id } },
        AND: { participants: { some: { parentId: parsed.data.parentId } } },
      },
    });
    if (existing) return NextResponse.json({ thread: existing });

    const thread = await prisma.chatThread.create({
      data: {
        type: "TEACHER_PARENT",
        participants: { create: [{ teacherId: teacher.id }, { parentId: parsed.data.parentId }] },
      },
    });
    return NextResponse.json({ thread }, { status: 201 });
  }

  // Admin path
  if (!parsed.data.teacherId) {
    return NextResponse.json({ error: "teacherId is required." }, { status: 400 });
  }
  const existing = await prisma.chatThread.findFirst({
    where: { type: "ADMIN_TEACHER", participants: { some: { teacherId: parsed.data.teacherId } } },
  });
  if (existing) return NextResponse.json({ thread: existing });

  const thread = await prisma.chatThread.create({
    data: {
      type: "ADMIN_TEACHER",
      participants: { create: { teacherId: parsed.data.teacherId } },
    },
  });
  return NextResponse.json({ thread }, { status: 201 });
}
