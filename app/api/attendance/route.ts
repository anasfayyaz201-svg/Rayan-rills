import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// GET /api/attendance?sectionId=xxx&date=2026-07-18
export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !["SUPER_ADMIN", "ADMIN", "TEACHER"].includes(session.user.role as string)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const sectionId = searchParams.get("sectionId");
  const dateParam = searchParams.get("date");
  if (!sectionId || !dateParam) {
    return NextResponse.json({ error: "sectionId and date are required" }, { status: 400 });
  }

  const date = new Date(dateParam);
  date.setHours(0, 0, 0, 0);
  const nextDay = new Date(date);
  nextDay.setDate(nextDay.getDate() + 1);

  const students = await prisma.student.findMany({
    where: { sectionId, status: "ACTIVE" },
    orderBy: { rollNumber: "asc" },
    include: {
      attendanceRecords: {
        where: { date: { gte: date, lt: nextDay } },
      },
    },
  });

  return NextResponse.json({
    students: students.map((s) => ({
      id: s.id,
      name: s.name,
      rollNumber: s.rollNumber,
      status: s.attendanceRecords[0]?.status ?? null,
    })),
  });
}

const markSchema = z.object({
  date: z.string(),
  records: z.array(
    z.object({
      studentId: z.string(),
      status: z.enum(["PRESENT", "ABSENT", "LEAVE", "LATE", "HALF_DAY"]),
    })
  ),
});

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !["SUPER_ADMIN", "ADMIN", "TEACHER"].includes(session.user.role as string)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const teacher = await prisma.teacher.findUnique({ where: { userId: session.user.id! } });
  // Admins/Super Admins can also mark attendance; fall back to any teacher record if none.
  const markerTeacher = teacher ?? (await prisma.teacher.findFirst());
  if (!markerTeacher) {
    return NextResponse.json(
      { error: "No teacher record exists to attribute this attendance to." },
      { status: 400 }
    );
  }

  const parsed = markSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const { date, records } = parsed.data;

  const day = new Date(date);
  day.setHours(0, 0, 0, 0);

  await prisma.$transaction(
    records.map((r) =>
      prisma.attendance.upsert({
        where: { studentId_date: { studentId: r.studentId, date: day } },
        update: { status: r.status, markedById: markerTeacher.id },
        create: {
          studentId: r.studentId,
          date: day,
          status: r.status,
          markedById: markerTeacher.id,
        },
      })
    )
  );

  await prisma.auditLog.create({
    data: {
      actorId: session.user.id!,
      action: "MARK_ATTENDANCE",
      entityType: "Attendance",
      entityId: day.toISOString(),
      metadata: { count: records.length },
    },
  });

  return NextResponse.json({ success: true });
}
