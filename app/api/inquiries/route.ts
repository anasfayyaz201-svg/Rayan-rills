import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (!session?.user || !["SUPER_ADMIN", "ADMIN"].includes(session.user.role as string)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const inquiries = await prisma.inquiry.findMany({ orderBy: { visitDate: "desc" } });
  return NextResponse.json({ inquiries });
}

const createSchema = z.object({
  visitorName: z.string().min(2),
  phone: z.string().min(1),
  email: z.string().email().optional().or(z.literal("")),
  studentName: z.string().optional(),
  studentAge: z.number().int().positive().optional(),
  interestedIn: z.string().optional(),
  notes: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !["SUPER_ADMIN", "ADMIN"].includes(session.user.role as string)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const inquiry = await prisma.inquiry.create({
    data: {
      visitorName: parsed.data.visitorName,
      phone: parsed.data.phone,
      email: parsed.data.email || undefined,
      studentName: parsed.data.studentName,
      studentAge: parsed.data.studentAge,
      interestedIn: parsed.data.interestedIn,
      notes: parsed.data.notes,
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: session.user.id!,
      action: "LOG_INQUIRY",
      entityType: "Inquiry",
      entityId: inquiry.id,
      metadata: { visitorName: parsed.data.visitorName },
    },
  });

  return NextResponse.json({ inquiry }, { status: 201 });
}
