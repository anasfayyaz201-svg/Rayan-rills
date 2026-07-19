import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let current = await prisma.session.findFirst({ where: { isCurrent: true } });

  // Bootstrap a default session if none exists yet, so the school can start
  // creating admissions/classes without a separate "set up your session" step.
  if (!current) {
    const now = new Date();
    const label = `${now.getFullYear()}-${String((now.getFullYear() + 1) % 100).padStart(2, "0")}`;
    current = await prisma.session.create({
      data: {
        label,
        startDate: new Date(now.getFullYear(), 0, 1),
        endDate: new Date(now.getFullYear() + 1, 0, 1),
        isCurrent: true,
      },
    });
  }

  const sessions = await prisma.session.findMany({ orderBy: { startDate: "desc" } });

  return NextResponse.json({ current, sessions });
}
