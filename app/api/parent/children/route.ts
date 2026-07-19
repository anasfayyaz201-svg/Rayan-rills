import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (!session?.user || session.user.role !== "PARENT") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const parent = await prisma.parent.findUnique({
    where: { userId: session.user.id! },
    include: {
      studentLinks: {
        include: { student: { include: { section: { include: { class: true } } } } },
      },
    },
  });
  if (!parent) return NextResponse.json({ children: [] });

  const children = parent.studentLinks.map((link) => ({
    id: link.student.id,
    name: link.student.name,
    rollNumber: link.student.rollNumber,
    relation: link.relation,
    className: `${link.student.section.class.name} · ${link.student.section.name}`,
  }));

  return NextResponse.json({ children });
}
