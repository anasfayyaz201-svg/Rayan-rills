import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const classes = await prisma.class.findMany({
    include: { sections: { include: { _count: { select: { students: true } } } } },
    orderBy: { name: "asc" },
  });
  return NextResponse.json({ classes });
}

const createSchema = z.object({
  name: z.string().regex(/^\d+$/, "Class must be just a number, e.g. 9, 10, 11 — add the section separately."),
});

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !["SUPER_ADMIN", "ADMIN"].includes(session.user.role as string)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const currentSession = await prisma.session.findFirst({ where: { isCurrent: true } });
  if (!currentSession) {
    return NextResponse.json({ error: "No active session found." }, { status: 400 });
  }

  const existing = await prisma.class.findFirst({
    where: { name: parsed.data.name, sessionId: currentSession.id },
  });
  if (existing) {
    return NextResponse.json({ error: "A class with this name already exists this session." }, { status: 409 });
  }

  const created = await prisma.class.create({
    data: { name: parsed.data.name, sessionId: currentSession.id },
  });
  return NextResponse.json({ class: created }, { status: 201 });
}
