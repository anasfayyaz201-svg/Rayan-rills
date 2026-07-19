import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatPeriod } from "@/lib/period";

const schema = z.object({ dueDate: z.string() });

// Generates one fee voucher per student per matching fee structure for
// their class, for a given billing period (derived from dueDate's month).
// Safe to run more than once for the same month — students who already
// have a voucher for that exact fee structure + period are skipped, not
// double-billed.
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !["SUPER_ADMIN", "ADMIN"].includes(session.user.role as string)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const dueDate = new Date(parsed.data.dueDate);
  const period = formatPeriod(dueDate);

  const currentSession = await prisma.session.findFirst({ where: { isCurrent: true } });
  if (!currentSession) {
    return NextResponse.json({ error: "No active session found." }, { status: 400 });
  }

  const [students, feeStructures, existingVouchers] = await Promise.all([
    prisma.student.findMany({
      where: { status: "ACTIVE" },
      include: { section: { include: { class: true } } },
    }),
    prisma.feeStructure.findMany({ where: { frequency: "Monthly" } }),
    prisma.feeVoucher.findMany({ where: { period }, select: { studentId: true, feeStructureId: true } }),
  ]);

  const existingKeys = new Set(existingVouchers.map((v) => `${v.studentId}::${v.feeStructureId}`));
  const structuresByClass = new Map<string, typeof feeStructures>();
  for (const fs of feeStructures) {
    const list = structuresByClass.get(fs.className) ?? [];
    list.push(fs);
    structuresByClass.set(fs.className, list);
  }

  const toCreate: {
    studentId: string;
    feeStructureId: string;
    sessionId: string;
    amountDue: number;
    dueDate: Date;
    period: string;
    status: "UNPAID";
  }[] = [];

  const classesTouched = new Set<string>();

  for (const student of students) {
    const className = student.section.class.name;
    const structures = structuresByClass.get(className) ?? [];
    for (const fs of structures) {
      const key = `${student.id}::${fs.id}`;
      if (existingKeys.has(key)) continue;
      toCreate.push({
        studentId: student.id,
        feeStructureId: fs.id,
        sessionId: currentSession.id,
        amountDue: fs.amount,
        dueDate,
        period,
        status: "UNPAID",
      });
      classesTouched.add(className);
    }
  }

  if (toCreate.length > 0) {
    await prisma.feeVoucher.createMany({ data: toCreate });
  }

  await prisma.auditLog.create({
    data: {
      actorId: session.user.id!,
      action: "BULK_GENERATE_FEES",
      entityType: "FeeVoucher",
      entityId: period,
      metadata: { period, generated: toCreate.length, classes: Array.from(classesTouched) },
    },
  });

  return NextResponse.json({
    period,
    generated: toCreate.length,
    skipped: existingKeys.size,
    studentsProcessed: students.length,
    classesTouched: Array.from(classesTouched),
  });
}
