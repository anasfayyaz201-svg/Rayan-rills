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

const { GET } = await import("@/app/api/sections/route");

describe("GET /api/sections — per-teacher class scoping", () => {
  let prisma: ReturnType<typeof createMockPrisma>;
  let sectionA: string, sectionB: string, sectionC: string;
  let teacherAUserId: string, teacherAId: string;

  beforeEach(async () => {
    prisma = createMockPrisma();
    mockPrisma.current = prisma;

    const classId = (await prisma.class.create({ data: { name: "Grade 9", sessionId: "sess1" } })).id;
    sectionA = (await prisma.section.create({ data: { name: "A", classId } })).id;
    sectionB = (await prisma.section.create({ data: { name: "B", classId } })).id;
    sectionC = (await prisma.section.create({ data: { name: "C", classId } })).id;

    const subjectId = (await prisma.subject.create({ data: { name: "Math" } })).id;

    const teacherAUser = await prisma.user.create({ data: { email: "a@x.com", passwordHash: "h", role: "TEACHER" } });
    teacherAUserId = teacherAUser.id;
    teacherAId = (await prisma.teacher.create({ data: { userId: teacherAUserId, name: "Teacher A", employeeCode: "TA" } })).id;

    // Teacher A only teaches Section A — NOT Section B or C
    await prisma.teacherSubjectAssignment.create({ data: { teacherId: teacherAId, subjectId, sectionId: sectionA } });
  });

  it("admin sees every section in the school", async () => {
    mockSession.current = { user: { id: "admin1", role: "ADMIN" } };
    const res = await GET();
    const body = await res.json();
    expect(body.sections.map((s: any) => s.id).sort()).toEqual([sectionA, sectionB, sectionC].sort());
  });

  it("a teacher only sees the sections they're actually assigned to teach", async () => {
    mockSession.current = { user: { id: teacherAUserId, role: "TEACHER" } };
    const res = await GET();
    const body = await res.json();
    expect(body.sections.length).toBe(1);
    expect(body.sections[0].id).toBe(sectionA);
  });

  it("a teacher assigned to no sections sees an empty list, not an error", async () => {
    const unassignedUser = await prisma.user.create({ data: { email: "b@x.com", passwordHash: "h", role: "TEACHER" } });
    await prisma.teacher.create({ data: { userId: unassignedUser.id, name: "New Teacher", employeeCode: "TB" } });
    mockSession.current = { user: { id: unassignedUser.id, role: "TEACHER" } };

    const res = await GET();
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.sections).toEqual([]);
  });

  it("a second teacher assigned to a different section sees only their own", async () => {
    const teacherBUser = await prisma.user.create({ data: { email: "c@x.com", passwordHash: "h", role: "TEACHER" } });
    const teacherBId = (await prisma.teacher.create({ data: { userId: teacherBUser.id, name: "Teacher B", employeeCode: "TC" } })).id;
    const subjectId2 = (await prisma.subject.create({ data: { name: "Science" } })).id;
    await prisma.teacherSubjectAssignment.create({ data: { teacherId: teacherBId, subjectId: subjectId2, sectionId: sectionB } });

    mockSession.current = { user: { id: teacherBUser.id, role: "TEACHER" } };
    const res = await GET();
    const body = await res.json();
    expect(body.sections.length).toBe(1);
    expect(body.sections[0].id).toBe(sectionB);
  });
});
