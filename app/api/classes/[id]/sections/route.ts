import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const createSchema = z.object({ name: z.string().min(1) });

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: classId } = await params;
  const session = await auth();
  if (!session?.user || !["SUPER_ADMIN", "ADMIN"].includes(session.user.role as string)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const cls = await prisma.class.findUnique({ where: { id: classId } });
  if (!cls) return NextResponse.json({ error: "Class not found." }, { status: 404 });

  const existing = await prisma.section.findFirst({ where: { name: parsed.data.name, classId } });
  if (existing) {
    return NextResponse.json({ error: "This section already exists for this class." }, { status: 409 });
  }

  const section = await prisma.section.create({ data: { name: parsed.data.name, classId } });
  return NextResponse.json({ section }, { status: 201 });
}
