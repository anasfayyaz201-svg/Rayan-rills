import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const createAdmissionSchema = z.object({
  applicantName: z.string().min(2),
  gender: z.enum(["MALE", "FEMALE", "OTHER"]).optional(),
  dateOfBirth: z.string().optional(),
  appliedFor: z.string().min(1),
  source: z.string().optional(),
  guardianName: z.string().optional(),
  guardianPhone: z.string().optional(),
  notes: z.string().optional(),
});

export async function GET() {
  const session = await auth();
  if (!session?.user || !["SUPER_ADMIN", "ADMIN"].includes(session.user.role as string)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admissions = await prisma.admission.findMany({
    include: { student: { select: { id: true } } },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ admissions });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !["SUPER_ADMIN", "ADMIN"].includes(session.user.role as string)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = createAdmissionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const data = parsed.data;

  const currentSession = await prisma.session.findFirst({ where: { isCurrent: true } });
  if (!currentSession) {
    return NextResponse.json(
      { error: "No active session found. Load the dashboard once to initialize it." },
      { status: 400 }
    );
  }

  const admission = await prisma.admission.create({
    data: {
      applicantName: data.applicantName,
      gender: data.gender,
      dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : undefined,
      appliedFor: data.appliedFor,
      source: data.source || "Self",
      guardianName: data.guardianName,
      guardianPhone: data.guardianPhone,
      notes: data.notes,
      sessionId: currentSession.id,
      stage: "ENQUIRY",
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: session.user.id!,
      action: "CREATE_ADMISSION",
      entityType: "Admission",
      entityId: admission.id,
      metadata: { applicantName: data.applicantName },
    },
  });

  return NextResponse.json({ admission }, { status: 201 });
}
