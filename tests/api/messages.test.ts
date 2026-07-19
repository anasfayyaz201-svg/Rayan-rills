import { describe, it, expect, vi, beforeEach } from "vitest";
import { createMockPrisma } from "../mocks/prisma-mock";

const { mockPrisma, mockSession } = vi.hoisted(() => ({
  mockPrisma: { current: null as any },
  mockSession: { current: null as any },
}));

vi.mock("@/lib/prisma", () => ({
  get prisma() {
    return mockPrisma.current;
  },
}));
vi.mock("@/lib/auth", () => ({ auth: async () => mockSession.current }));

const { POST: createThread } = await import("@/app/api/chat/threads/route");
const { GET: getParents } = await import("@/app/api/teacher/parents/route");

function makeRequest(body: any) {
  return { json: async () => body } as any;
}

describe("Teacher-initiated messaging", () => {
  let prisma: ReturnType<typeof createMockPrisma>;
  let teacherUserId: string, teacherId: string;
  let sectionA: string, sectionB: string;
  let parentInClassId: string, parentOutsideClassId: string;

  beforeEach(async () => {
    prisma = createMockPrisma();
    mockPrisma.current = prisma;

    const classId = (await prisma.class.create({ data: { name: "Grade 9", sessionId: "sess1" } })).id;
    sectionA = (await prisma.section.create({ data: { name: "A", classId } })).id;
    sectionB = (await prisma.section.create({ data: { name: "B", classId } })).id;

    const teacherUser = await prisma.user.create({ data: { email: "t@x.com", passwordHash: "h", role: "TEACHER" } });
    teacherUserId = teacherUser.id;
    teacherId = (await prisma.teacher.create({ data: { userId: teacherUserId, name: "Teacher", employeeCode: "T1" } })).id;
    const subjectId = (await prisma.subject.create({ data: { name: "Math" } })).id;
    await prisma.teacherSubjectAssignment.create({ data: { teacherId, subjectId, sectionId: sectionA } });

    // A student the teacher DOES teach (section A), with a linked parent
    const studentInUser = await prisma.user.create({ data: { email: "s1@x.com", passwordHash: "h", role: "STUDENT" } });
    const studentInId = (await prisma.student.create({ data: { userId: studentInUser.id, name: "In-Class Kid", rollNumber: "R1", sectionId: sectionA } })).id;
    const parentInUser = await prisma.user.create({ data: { email: "p1@x.com", passwordHash: "h", role: "PARENT" } });
    parentInClassId = (await prisma.parent.create({ data: { userId: parentInUser.id, name: "In-Class Parent" } })).id;
    await prisma.parentStudentLink.create({ data: { parentId: parentInClassId, studentId: studentInId, relation: "Father" } });

    // A student the teacher does NOT teach (section B), with a different parent
    const studentOutUser = await prisma.user.create({ data: { email: "s2@x.com", passwordHash: "h", role: "STUDENT" } });
    const studentOutId = (await prisma.student.create({ data: { userId: studentOutUser.id, name: "Other Kid", rollNumber: "R2", sectionId: sectionB } })).id;
    const parentOutUser = await prisma.user.create({ data: { email: "p2@x.com", passwordHash: "h", role: "PARENT" } });
    parentOutsideClassId = (await prisma.parent.create({ data: { userId: parentOutUser.id, name: "Outside Parent" } })).id;
    await prisma.parentStudentLink.create({ data: { parentId: parentOutsideClassId, studentId: studentOutId, relation: "Mother" } });

    mockSession.current = { user: { id: teacherUserId, role: "TEACHER" } };
  });

  it("a teacher can list parents of their own students only", async () => {
    const res = await getParents();
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.parents.length).toBe(1);
    expect(body.parents[0].id).toBe(parentInClassId);
  });

  it("a teacher can start a conversation with a parent of their own student", async () => {
    const res = await createThread(makeRequest({ parentId: parentInClassId }));
    expect(res.status).toBe(201);
    const participants = prisma.__store["chatThreadParticipant"];
    expect(participants.some((p: any) => p.teacherId === teacherId)).toBe(true);
    expect(participants.some((p: any) => p.parentId === parentInClassId)).toBe(true);
  });

  it("a teacher CANNOT start a conversation with a parent of a student they don't teach", async () => {
    const res = await createThread(makeRequest({ parentId: parentOutsideClassId }));
    expect(res.status).toBe(403);
  });

  it("a teacher can start a conversation with admin", async () => {
    const res = await createThread(makeRequest({ target: "ADMIN" }));
    expect(res.status).toBe(201);
    const thread = prisma.__store["chatThread"][0];
    expect(thread.type).toBe("ADMIN_TEACHER");
  });

  it("reuses an existing thread instead of creating a duplicate", async () => {
    await createThread(makeRequest({ parentId: parentInClassId }));
    await createThread(makeRequest({ parentId: parentInClassId }));
    expect(prisma.__store["chatThread"].length).toBe(1);
  });
});
