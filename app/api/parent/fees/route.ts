import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== "PARENT") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { searchParams } = new URL(req.url);
  const studentId = searchParams.get("studentId");
  if (!studentId) return NextResponse.json({ error: "studentId required" }, { status: 400 });

  const parent = await prisma.parent.findUnique({ where: { userId: session.user.id! } });
  const link = parent && await prisma.parentStudentLink.findUnique({
    where: { parentId_studentId: { parentId: parent.id, studentId } },
  });
  if (!link) return NextResponse.json({ error: "Not your child." }, { status: 403 });

  const vouchers = await prisma.feeVoucher.findMany({
    where: { studentId },
    include: { feeStructure: true },
    orderBy: { dueDate: "desc" },
  });
  return NextResponse.json({ vouchers });
}
