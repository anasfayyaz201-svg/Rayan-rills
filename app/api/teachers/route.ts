import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const createSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  employeeCode: z.string().min(1),
  gender: z.enum(["MALE", "FEMALE", "OTHER"]).optional(),
  qualification: z.string().optional(),
  phone: z.string().optional(),
  password: z.string().min(8),
  subjectIds: z.array(z.string()).optional(),
  sectionIds: z.array(z.string()).optional(),
});

export async function GET() {
  const session = await auth();
  if (!session?.user || !["SUPER_ADMIN", "ADMIN"].includes(session.user.role as string)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const teachers = await prisma.teacher.findMany({
    include: {
      user: { select: { email: true, status: true } },
      subjectAssignments: { include: { subject: true, section: { include: { class: true } } } },
    },
    orderBy: { name: "asc" },
  });
  return NextResponse.json({ teachers });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !["SUPER_ADMIN", "ADMIN"].includes(session.user.role as string)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const { name, email, employeeCode, gender, qualification, phone, password, subjectIds = [], sectionIds = [] } = parsed.data;

  const [existingUser, existingCode] = await Promise.all([
    prisma.user.findUnique({ where: { email } }),
    prisma.teacher.findUnique({ where: { employeeCode } }),
  ]);
  if (existingUser) return NextResponse.json({ error: "Email already in use." }, { status: 409 });
  if (existingCode) return NextResponse.json({ error: "Employee code already in use." }, { status: 409 });

  if (subjectIds.length !== sectionIds.length) {
    return NextResponse.json(
      { error: "Each subject assignment needs a matching section." },
      { status: 400 }
    );
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const teacher = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email,
        passwordHash,
        role: "TEACHER",
        teacher: {
          create: { name, employeeCode, gender, qualification, phone, joiningDate: new Date() },
        },
      },
      include: { teacher: true },
    });

    for (let i = 0; i < subjectIds.length; i++) {
      await tx.teacherSubjectAssignment.create({
        data: {
          teacherId: user.teacher!.id,
          subjectId: subjectIds[i],
          sectionId: sectionIds[i],
        },
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: session.user!.id!,
        action: "CREATE_TEACHER",
        entityType: "Teacher",
        entityId: user.teacher!.id,
        metadata: { name, employeeCode },
      },
    });

    return user.teacher;
  });

  return NextResponse.json({ teacher }, { status: 201 });
}
