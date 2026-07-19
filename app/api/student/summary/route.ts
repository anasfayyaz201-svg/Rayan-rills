import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (!session?.user || session.user.role !== "STUDENT") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const student = await prisma.student.findUnique({
    where: { userId: session.user.id! },
    include: { section: { include: { class: true } } },
  });
  if (!student) return NextResponse.json({ error: "Student profile not found" }, { status: 404 });

  const [attendanceRecords, pendingWork, unpaidVouchers] = await Promise.all([
    prisma.attendance.findMany({ where: { studentId: student.id } }),
    prisma.submission.count({ where: { studentId: student.id, status: "NOT_SUBMITTED" } }),
    prisma.feeVoucher.count({ where: { studentId: student.id, status: { in: ["UNPAID", "PARTIALLY_PAID", "OVERDUE"] } } }),
  ]);

  const presentCount = attendanceRecords.filter((a) => a.status === "PRESENT").length;
  const attendancePct = attendanceRecords.length > 0 ? Math.round((presentCount / attendanceRecords.length) * 100) : null;

  return NextResponse.json({
    name: student.name,
    rollNumber: student.rollNumber,
    className: `${student.section.class.name} · ${student.section.name}`,
    attendancePct,
    pendingWork,
    unpaidVouchers,
  });
}
