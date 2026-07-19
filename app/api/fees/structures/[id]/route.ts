import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user || !["SUPER_ADMIN", "ADMIN"].includes(session.user.role as string)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const existing = await prisma.feeStructure.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Fee structure not found." }, { status: 404 });

  await prisma.$transaction([
    prisma.payment.deleteMany({ where: { feeVoucher: { feeStructureId: id } } }),
    prisma.feeVoucher.deleteMany({ where: { feeStructureId: id } }),
    prisma.feeStructure.delete({ where: { id } }),
  ]);

  return NextResponse.json({ success: true });
}
