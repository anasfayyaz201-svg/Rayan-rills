import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatPeriod } from "@/lib/period";

const createStudentSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  rollNumber: z.string().min(1),
  gender: z.enum(["MALE", "FEMALE", "OTHER"]).optional(),
  sectionId: z.string().min(1),
  password: z.string().min(8),
  guardianName: z.string().optional(),
  guardianPhone: z.string().optional(),
  parentId: z.string().optional(),
  relation: z.string().optional(),
});

export async function GET() {
  const session = await auth();
  if (!session?.user || !["SUPER_ADMIN", "ADMIN", "TEACHER"].includes(session.user.role as string)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let sectionFilter: { sectionId: { in: string[] } } | undefined;
  if (session.user.role === "TEACHER") {
    const teacher = await prisma.teacher.findUnique({
      where: { userId: session.user.id! },
      include: { subjectAssignments: { select: { sectionId: true } } },
    });
    const sectionIds = [...new Set(teacher?.subjectAssignments.map((a) => a.sectionId) ?? [])];
    sectionFilter = { sectionId: { in: sectionIds } };
  }

  const students = await prisma.student.findMany({
    where: sectionFilter,
    include: {
      section: { include: { class: true } },
      user: { select: { email: true, status: true } },
      parentLinks: {
        include: {
          parent: {
            include: {
              studentLinks: {
                include: { student: { select: { id: true, name: true, rollNumber: true } } },
              },
            },
          },
        },
      },
    },
    orderBy: { name: "asc" },
  });

  const studentsWithSiblings = students.map((s) => {
    const siblingMap = new Map<string, { id: string; name: string; rollNumber: string }>();
    for (const link of s.parentLinks) {
      for (const otherLink of link.parent.studentLinks) {
        if (otherLink.student.id !== s.id) {
          siblingMap.set(otherLink.student.id, otherLink.student);
        }
      }
    }
    const { parentLinks, ...rest } = s;
    void parentLinks;
    return { ...rest, siblings: Array.from(siblingMap.values()) };
  });

  return NextResponse.json({ students: studentsWithSiblings });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !["SUPER_ADMIN", "ADMIN"].includes(session.user.role as string)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = createStudentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { name, email, rollNumber, gender, sectionId, password, guardianName, guardianPhone, parentId, relation } = parsed.data;

  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) {
    return NextResponse.json({ error: "Email already in use." }, { status: 409 });
  }
  const existingRoll = await prisma.student.findUnique({ where: { rollNumber } });
  if (existingRoll) {
    return NextResponse.json({ error: "Roll number already in use." }, { status: 409 });
  }

  const section = await prisma.section.findUnique({ where: { id: sectionId }, include: { class: true } });
  if (!section) {
    return NextResponse.json({ error: "Selected class/section doesn't exist." }, { status: 400 });
  }

  if (parentId) {
    const parent = await prisma.parent.findUnique({ where: { id: parentId } });
    if (!parent) {
      return NextResponse.json({ error: "Selected parent doesn't exist." }, { status: 400 });
    }
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const student = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email,
        passwordHash,
        role: "STUDENT",
        student: {
          create: { name, rollNumber, gender, sectionId, guardianName, guardianPhone },
        },
      },
      include: { student: true },
    });

    if (parentId) {
      await tx.parentStudentLink.create({
        data: { parentId, studentId: user.student!.id, relation: relation || "Guardian" },
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: session.user!.id!,
        action: "CREATE_STUDENT",
        entityType: "Student",
        entityId: user.student!.id,
        metadata: { name, rollNumber },
      },
    });

    const currentSession = await tx.session.findFirst({ where: { isCurrent: true } });
    const feeStructures = await tx.feeStructure.findMany({ where: { className: section.class.name } });

    let feesGenerated = 0;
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
      feesGenerated = feeStructures.length;
    }

    return {
      student: user.student,
      feesGenerated,
      feeGenerationSkippedReason:
        feesGenerated > 0
          ? null
          : !currentSession
          ? "No active session is set."
          : `No fee structure exists for "${section.class.name}" yet.`,
    };
  });

  return NextResponse.json(student, { status: 201 });
}
