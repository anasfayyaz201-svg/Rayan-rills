import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const structures = await prisma.feeStructure.findMany({ orderBy: { className: "asc" } });
  return NextResponse.json({ structures });
}

const createSchema = z.object({
  className: z.string().min(1),
  amount: z.number().positive(),
  frequency: z.string().min(1),
  category: z.string().min(1),
});

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !["SUPER_ADMIN", "ADMIN"].includes(session.user.role as string)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const existing = await prisma.feeStructure.findFirst({
    where: { className: parsed.data.className, category: parsed.data.category },
  });
  if (existing) {
    return NextResponse.json(
      { error: `A "${parsed.data.category}" fee structure already exists for "${parsed.data.className}". Edit or delete the existing one instead of adding another.` },
      { status: 409 }
    );
  }

  const structure = await prisma.feeStructure.create({ data: parsed.data });
  return NextResponse.json({ structure }, { status: 201 });
}
