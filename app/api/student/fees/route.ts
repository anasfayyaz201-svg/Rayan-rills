import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (!session?.user || session.user.role !== "STUDENT") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const student = await prisma.student.findUnique({ where: { userId: session.user.id! } });
  if (!student) return NextResponse.json({ vouchers: [] });

  const vouchers = await prisma.feeVoucher.findMany({
    where: { studentId: student.id },
    include: { feeStructure: true },
    orderBy: { dueDate: "desc" },
  });
  return NextResponse.json({ vouchers });
}
