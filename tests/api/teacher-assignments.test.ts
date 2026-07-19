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

const { POST: addAssignment } = await import("@/app/api/teachers/[id]/assignments/route");
const { DELETE: removeAssignment } = await import("@/app/api/teacher-assignments/[id]/route");

function makeRequest(body: any) {
  return { json: async () => body } as any;
}

describe("Editing an existing teacher's subject assignments", () => {
  let prisma: ReturnType<typeof createMockPrisma>;
  let teacherId: string;
  let sectionId: string;
  let mathId: string, biologyId: string;

  beforeEach(async () => {
    prisma = createMockPrisma();
    mockPrisma.current = prisma;

    const classId = (await prisma.class.create({ data: { name: "Grade 9", sessionId: "sess1" } })).id;
    sectionId = (await prisma.section.create({ data: { name: "A", classId } })).id;
    mathId = (await prisma.subject.create({ data: { name: "Math" } })).id;
    biologyId = (await prisma.subject.create({ data: { name: "Biology" } })).id;

    const teacherUser = await prisma.user.create({ data: { email: "t@x.com", passwordHash: "h", role: "TEACHER" } });
    teacherId = (await prisma.teacher.create({ data: { userId: teacherUser.id, name: "Teacher", employeeCode: "T1" } })).id;
    await prisma.teacherSubjectAssignment.create({ data: { teacherId, subjectId: mathId, sectionId } });

    mockSession.current = { user: { id: "admin1", role: "ADMIN" } };
  });

  it("admin can add a new subject to an existing teacher", async () => {
    const res = await addAssignment(makeRequest({ subjectId: biologyId, sectionId }), {
      params: Promise.resolve({ id: teacherId }),
    });
    expect(res.status).toBe(201);
    const assignments = prisma.__store["teacherSubjectAssignment"].filter((a: any) => a.teacherId === teacherId);
    expect(assignments.length).toBe(2);
  });

  it("rejects adding a duplicate subject+section the teacher already has", async () => {
    const res = await addAssignment(makeRequest({ subjectId: mathId, sectionId }), {
      params: Promise.resolve({ id: teacherId }),
    });
    expect(res.status).toBe(409);
  });

  it("admin can remove a subject from an existing teacher", async () => {
    const assignment = prisma.__store["teacherSubjectAssignment"][0];
    const res = await removeAssignment(makeRequest(null), { params: Promise.resolve({ id: assignment.id }) });
    expect(res.status).toBe(200);
    const remaining = prisma.__store["teacherSubjectAssignment"].filter((a: any) => a.teacherId === teacherId);
    expect(remaining.length).toBe(0);
  });

  it("a teacher (non-admin) cannot add assignments to themselves", async () => {
    mockSession.current = { user: { id: "t1", role: "TEACHER" } };
    const res = await addAssignment(makeRequest({ subjectId: biologyId, sectionId }), {
      params: Promise.resolve({ id: teacherId }),
    });
    expect(res.status).toBe(401);
  });

  it("removing an assignment doesn't affect the teacher's other assignments", async () => {
    await addAssignment(makeRequest({ subjectId: biologyId, sectionId }), { params: Promise.resolve({ id: teacherId }) });
    const mathAssignment = prisma.__store["teacherSubjectAssignment"].find((a: any) => a.subjectId === mathId);

    await removeAssignment(makeRequest(null), { params: Promise.resolve({ id: mathAssignment.id }) });

    const remaining = prisma.__store["teacherSubjectAssignment"].filter((a: any) => a.teacherId === teacherId);
    expect(remaining.length).toBe(1);
    expect(remaining[0].subjectId).toBe(biologyId);
  });
});
