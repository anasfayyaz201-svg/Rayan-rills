import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (!session?.user || session.user.role !== "STUDENT") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const student = await prisma.student.findUnique({ where: { userId: session.user.id! } });
  if (!student) return NextResponse.json({ submissions: [] });

  const submissions = await prisma.submission.findMany({
    where: { studentId: student.id },
    include: { assessment: { include: { subject: true } } },
    orderBy: { assessment: { createdAt: "desc" } },
  });
  return NextResponse.json({ submissions });
}
