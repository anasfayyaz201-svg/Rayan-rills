import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const paySchema = z.object({
  amount: z.number().positive(),
  method: z.string().min(1),
  transactionRef: z.string().optional(),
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

  const parsed = paySchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const voucher = await prisma.feeVoucher.findUnique({ where: { id } });
  if (!voucher) return NextResponse.json({ error: "Voucher not found." }, { status: 404 });
  if (voucher.status === "CANCELLED") {
    return NextResponse.json({ error: "This voucher is cancelled." }, { status: 400 });
  }

  const newAmountPaid = voucher.amountPaid + parsed.data.amount;
  if (newAmountPaid > voucher.amountDue) {
    return NextResponse.json(
      { error: `Payment exceeds amount due (remaining: ${voucher.amountDue - voucher.amountPaid}).` },
      { status: 400 }
    );
  }

  const newStatus = newAmountPaid >= voucher.amountDue ? "PAID" : "PARTIALLY_PAID";

  const result = await prisma.$transaction(async (tx) => {
    await tx.payment.create({
      data: {
        feeVoucherId: id,
        amount: parsed.data.amount,
        method: parsed.data.method,
        transactionRef: parsed.data.transactionRef,
      },
    });

    const updated = await tx.feeVoucher.update({
      where: { id },
      data: {
        amountPaid: newAmountPaid,
        status: newStatus,
        paidAt: newStatus === "PAID" ? new Date() : undefined,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: session.user!.id!,
        action: "RECORD_PAYMENT",
        entityType: "FeeVoucher",
        entityId: id,
        metadata: { amount: parsed.data.amount, method: parsed.data.method },
      },
    });

    return updated;
  });

  return NextResponse.json({ voucher: result });
}
