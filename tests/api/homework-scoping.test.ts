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

const { GET: getHomework, POST: createHomework } = await import("@/app/api/homework/route");
const { GET: getStudentHomework } = await import("@/app/api/student/homework/route");

function makeRequest(body: any) {
  return { json: async () => body } as any;
}

describe("Homework — scoped per section, not just per subject", () => {
  let prisma: ReturnType<typeof createMockPrisma>;
  let sectionA: string, sectionB: string;
  let mathId: string;
  let teacherAUserId: string, teacherAId: string;
  let teacherBUserId: string, teacherBId: string;
  let studentInAUserId: string, studentInBUserId: string;

  beforeEach(async () => {
    prisma = createMockPrisma();
    mockPrisma.current = prisma;

    const classId = (await prisma.class.create({ data: { name: "Grade 9", sessionId: "sess1" } })).id;
    sectionA = (await prisma.section.create({ data: { name: "A", classId } })).id;
    sectionB = (await prisma.section.create({ data: { name: "B", classId } })).id;
    // Both sections study Math, but taught by DIFFERENT teachers — this is
    // exactly the scenario that used to leak homework across sections.
    mathId = (await prisma.subject.create({ data: { name: "Math" } })).id;

    const teacherAUser = await prisma.user.create({ data: { email: "ta@x.com", passwordHash: "h", role: "TEACHER" } });
    teacherAUserId = teacherAUser.id;
    teacherAId = (await prisma.teacher.create({ data: { userId: teacherAUserId, name: "Teacher A", employeeCode: "TA" } })).id;
    await prisma.teacherSubjectAssignment.create({ data: { teacherId: teacherAId, subjectId: mathId, sectionId: sectionA } });

    const teacherBUser = await prisma.user.create({ data: { email: "tb@x.com", passwordHash: "h", role: "TEACHER" } });
    teacherBUserId = teacherBUser.id;
    teacherBId = (await prisma.teacher.create({ data: { userId: teacherBUserId, name: "Teacher B", employeeCode: "TB" } })).id;
    await prisma.teacherSubjectAssignment.create({ data: { teacherId: teacherBId, subjectId: mathId, sectionId: sectionB } });

    const studentAUser = await prisma.user.create({ data: { email: "s1@x.com", passwordHash: "h", role: "STUDENT" } });
    studentInAUserId = studentAUser.id;
    await prisma.student.create({ data: { userId: studentInAUserId, name: "Kid A", rollNumber: "R1", sectionId: sectionA } });

    const studentBUser = await prisma.user.create({ data: { email: "s2@x.com", passwordHash: "h", role: "STUDENT" } });
    studentInBUserId = studentBUser.id;
    await prisma.student.create({ data: { userId: studentInBUserId, name: "Kid B", rollNumber: "R2", sectionId: sectionB } });
  });

  it("a teacher can assign homework for a class they actually teach", async () => {
    mockSession.current = { user: { id: teacherAUserId, role: "TEACHER" } };
    const res = await createHomework(
      makeRequest({ subjectId: mathId, sectionId: sectionA, title: "Ch. 3 problems", dueDate: "2026-08-01" })
    );
    expect(res.status).toBe(201);
  });

  it("a teacher CANNOT assign homework for a section they don't teach that subject in", async () => {
    mockSession.current = { user: { id: teacherAUserId, role: "TEACHER" } };
    const res = await createHomework(
      makeRequest({ subjectId: mathId, sectionId: sectionB, title: "Sneaky homework", dueDate: "2026-08-01" })
    );
    expect(res.status).toBe(403);
  });

  it("Section B students do NOT see Section A's Math homework, even though both study Math", async () => {
    mockSession.current = { user: { id: teacherAUserId, role: "TEACHER" } };
    await createHomework(
      makeRequest({ subjectId: mathId, sectionId: sectionA, title: "Section A only homework", dueDate: "2026-08-01" })
    );

    mockSession.current = { user: { id: studentInBUserId, role: "STUDENT" } };
    const res = await getStudentHomework();
    const body = await res.json();
    expect(body.homework.length).toBe(0);
  });

  it("Section A students DO see their own section's homework", async () => {
    mockSession.current = { user: { id: teacherAUserId, role: "TEACHER" } };
    await createHomework(
      makeRequest({ subjectId: mathId, sectionId: sectionA, title: "Section A only homework", dueDate: "2026-08-01" })
    );

    mockSession.current = { user: { id: studentInAUserId, role: "STUDENT" } };
    const res = await getStudentHomework();
    const body = await res.json();
    expect(body.homework.length).toBe(1);
    expect(body.homework[0].title).toBe("Section A only homework");
  });

  it("Teacher A's homework list only shows their own section's assignments, not Teacher B's", async () => {
    mockSession.current = { user: { id: teacherAUserId, role: "TEACHER" } };
    await createHomework(makeRequest({ subjectId: mathId, sectionId: sectionA, title: "A's homework", dueDate: "2026-08-01" }));

    mockSession.current = { user: { id: teacherBUserId, role: "TEACHER" } };
    await createHomework(makeRequest({ subjectId: mathId, sectionId: sectionB, title: "B's homework", dueDate: "2026-08-01" }));

    mockSession.current = { user: { id: teacherAUserId, role: "TEACHER" } };
    const res = await getHomework();
    const body = await res.json();
    expect(body.homework.length).toBe(1);
    expect(body.homework[0].title).toBe("A's homework");
  });

  it("an admin sees homework from every section", async () => {
    mockSession.current = { user: { id: teacherAUserId, role: "TEACHER" } };
    await createHomework(makeRequest({ subjectId: mathId, sectionId: sectionA, title: "A's homework", dueDate: "2026-08-01" }));
    mockSession.current = { user: { id: teacherBUserId, role: "TEACHER" } };
    await createHomework(makeRequest({ subjectId: mathId, sectionId: sectionB, title: "B's homework", dueDate: "2026-08-01" }));

    mockSession.current = { user: { id: "admin1", role: "ADMIN" } };
    const res = await getHomework();
    const body = await res.json();
    expect(body.homework.length).toBe(2);
  });
});
