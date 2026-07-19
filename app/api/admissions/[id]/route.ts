import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const updateStageSchema = z.object({
  stage: z.enum(["ENQUIRY", "ACTIVE", "WON", "PASSIVE"]),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user || !["SUPER_ADMIN", "ADMIN"].includes(session.user.role as string)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = updateStageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const existing = await prisma.admission.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Admission not found" }, { status: 404 });
  }

  // Moving to WON without going through enrollment would leave an
  // enrolled-looking record with no actual Student — block that here.
  if (parsed.data.stage === "WON") {
    return NextResponse.json(
      { error: "Use the Enroll action to move an applicant to Won." },
      { status: 400 }
    );
  }

  const admission = await prisma.admission.update({
    where: { id },
    data: { stage: parsed.data.stage },
  });

  await prisma.auditLog.create({
    data: {
      actorId: session.user.id!,
      action: "UPDATE_ADMISSION_STAGE",
      entityType: "Admission",
      entityId: id,
      metadata: { stage: parsed.data.stage },
    },
  });

  return NextResponse.json({ admission });
}
