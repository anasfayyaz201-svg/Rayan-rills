import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatPeriod } from "@/lib/period";

export async function GET() {
  const session = await auth();
  if (!session?.user || !["SUPER_ADMIN", "ADMIN"].includes(session.user.role as string)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const vouchers = await prisma.feeVoucher.findMany({
    include: {
      student: { include: { section: { include: { class: true } } } },
      feeStructure: true,
    },
    orderBy: { dueDate: "asc" },
  });
  return NextResponse.json({ vouchers });
}

const createSchema = z.object({
  studentId: z.string(),
  feeStructureId: z.string(),
  dueDate: z.string(),
});

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !["SUPER_ADMIN", "ADMIN"].includes(session.user.role as string)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const [structure, currentSession] = await Promise.all([
    prisma.feeStructure.findUnique({ where: { id: parsed.data.feeStructureId } }),
    prisma.session.findFirst({ where: { isCurrent: true } }),
  ]);
  if (!structure) return NextResponse.json({ error: "Fee structure not found." }, { status: 404 });
  if (!currentSession) return NextResponse.json({ error: "No active session." }, { status: 400 });

  const dueDate = new Date(parsed.data.dueDate);

  const voucher = await prisma.feeVoucher.create({
    data: {
      studentId: parsed.data.studentId,
      feeStructureId: structure.id,
      sessionId: currentSession.id,
      amountDue: structure.amount,
      dueDate,
      period: formatPeriod(dueDate),
      status: "UNPAID",
    },
  });
  return NextResponse.json({ voucher }, { status: 201 });
}
