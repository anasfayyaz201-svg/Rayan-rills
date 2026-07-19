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
  if (!student) return NextResponse.json({ entries: [], className: "", sectionName: "" });

  const entries = await prisma.assessment.findMany({
    where: { sectionId: student.sectionId, type: "EXAM" },
    include: { subject: true },
    orderBy: { datesheetDate: "asc" },
  });

  return NextResponse.json({
    entries,
    className: student.section.class.name,
    sectionName: student.section.name,
  });
}
