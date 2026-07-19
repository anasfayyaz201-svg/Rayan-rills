import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Confirms the current user is actually a participant of this thread (or an
// admin, who has oversight access). Without this, any authenticated user
// could read or post into any conversation just by knowing its thread ID —
// including private teacher<->parent messages about someone else's child.
async function assertParticipant(threadId: string, userId: string, role: string) {
  if (["SUPER_ADMIN", "ADMIN"].includes(role)) return true;

  const [teacher, student, parent] = await Promise.all([
    prisma.teacher.findUnique({ where: { userId } }),
    prisma.student.findUnique({ where: { userId } }),
    prisma.parent.findUnique({ where: { userId } }),
  ]);

  const participant = await prisma.chatThreadParticipant.findFirst({
    where: {
      threadId,
      OR: [
        teacher ? { teacherId: teacher.id } : undefined,
        student ? { studentId: student.id } : undefined,
        parent ? { parentId: parent.id } : undefined,
      ].filter(Boolean) as object[],
    },
  });

  return !!participant;
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const allowed = await assertParticipant(id, session.user.id!, session.user.role as string);
  if (!allowed) {
    return NextResponse.json({ error: "You're not part of this conversation." }, { status: 403 });
  }

  const messages = await prisma.message.findMany({
    where: { threadId: id },
    include: { sender: { select: { email: true, role: true } } },
    orderBy: { sentAt: "asc" },
  });
  return NextResponse.json({ messages });
}

const sendSchema = z.object({ content: z.string().min(1) });

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const allowed = await assertParticipant(id, session.user.id!, session.user.role as string);
  if (!allowed) {
    return NextResponse.json({ error: "You're not part of this conversation." }, { status: 403 });
  }

  const parsed = sendSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const message = await prisma.message.create({
    data: {
      threadId: id,
      senderId: session.user.id!,
      content: parsed.data.content,
    },
    include: { sender: { select: { email: true, role: true } } },
  });
  return NextResponse.json({ message }, { status: 201 });
}
