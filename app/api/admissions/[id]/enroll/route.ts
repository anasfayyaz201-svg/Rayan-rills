import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatPeriod } from "@/lib/period";

const enrollSchema = z.object({
  email: z.string().email(),
  rollNumber: z.string().min(1),
  sectionId: z.string().min(1),
  password: z.string().min(8),
  parentId: z.string().optional(),
  relation: z.string().optional(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user || !["SUPER_ADMIN", "ADMIN"].includes(session.user.role as string)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = enrollSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { email, rollNumber, sectionId, password, parentId, relation } = parsed.data;

  const admission = await prisma.admission.findUnique({
    where: { id },
    include: { student: true },
  });
  if (!admission) {
    return NextResponse.json({ error: "Admission not found" }, { status: 404 });
  }
  if (admission.student) {
    return NextResponse.json({ error: "This applicant is already enrolled." }, { status: 409 });
  }

  const [existingUser, existingRoll, section] = await Promise.all([
    prisma.user.findUnique({ where: { email } }),
    prisma.student.findUnique({ where: { rollNumber } }),
    prisma.section.findUnique({ where: { id: sectionId }, include: { class: true } }),
  ]);
  if (existingUser) {
    return NextResponse.json({ error: "Email already in use." }, { status: 409 });
  }
  if (existingRoll) {
    return NextResponse.json({ error: "Roll number already in use." }, { status: 409 });
  }
  if (!section) {
    return NextResponse.json({ error: "Selected class/section doesn't exist." }, { status: 400 });
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const result = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email,
        passwordHash,
        role: "STUDENT",
        student: {
          create: {
            name: admission.applicantName,
            rollNumber,
            gender: admission.gender,
            dateOfBirth: admission.dateOfBirth,
            sectionId,
            admissionId: admission.id,
          },
        },
      },
      include: { student: true },
    });

    const updatedAdmission = await tx.admission.update({
      where: { id },
      data: { stage: "WON" },
    });

    if (parentId) {
      await tx.parentStudentLink.create({
        data: { parentId, studentId: user.student!.id, relation: relation || "Guardian" },
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: session.user!.id!,
        action: "ENROLL_ADMISSION",
        entityType: "Admission",
        entityId: id,
        metadata: { studentId: user.student!.id, rollNumber },
      },
    });

    // Auto-generate fee vouchers for this student based on whatever fee
    // structures exist for their class, so a new admission doesn't leave
    // fees to be set up manually and risk being forgotten.
    const currentSession = await tx.session.findFirst({ where: { isCurrent: true } });
    const feeStructures = await tx.feeStructure.findMany({ where: { className: section.class.name } });

    if (currentSession && feeStructures.length > 0) {
      const dueDate = new Date();
      dueDate.setDate(dueDate.getDate() + 30);
      const period = formatPeriod(dueDate);

      await tx.feeVoucher.createMany({
        data: feeStructures.map((fs) => ({
          studentId: user.student!.id,
          feeStructureId: fs.id,
          sessionId: currentSession.id,
          amountDue: fs.amount,
          dueDate,
          period,
          status: "UNPAID" as const,
        })),
      });
    }

    return { student: user.student, admission: updatedAdmission };
  });

  return NextResponse.json(result, { status: 201 });
}
