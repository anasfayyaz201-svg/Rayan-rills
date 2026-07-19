import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const sectionId = searchParams.get("sectionId");
  if (!sectionId) return NextResponse.json({ error: "sectionId required" }, { status: 400 });

  const entries = await prisma.timetableEntry.findMany({
    where: { sectionId },
    include: { subject: true },
    orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
  });
  return NextResponse.json({ entries });
}

const createSchema = z.object({
  sectionId: z.string(),
  subjectId: z.string(),
  dayOfWeek: z.number().min(0).max(6),
  startTime: z.string(),
  endTime: z.string(),
  room: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !["SUPER_ADMIN", "ADMIN"].includes(session.user.role as string)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  // Prevent double-booking the same section on the same day/time
  const overlap = await prisma.timetableEntry.findFirst({
    where: {
      sectionId: parsed.data.sectionId,
      dayOfWeek: parsed.data.dayOfWeek,
      startTime: parsed.data.startTime,
    },
  });
  if (overlap) {
    return NextResponse.json({ error: "This section already has a class at that time." }, { status: 409 });
  }

  const entry = await prisma.timetableEntry.create({ data: parsed.data });
  return NextResponse.json({ entry }, { status: 201 });
}
