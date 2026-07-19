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

const { GET: getStudentDatesheet } = await import("@/app/api/student/datesheet/route");
const { GET: getParentDatesheet } = await import("@/app/api/parent/datesheet/route");

function makeUrlRequest(url: string) {
  return { url } as any;
}

describe("Datesheet views — student and parent", () => {
  let prisma: ReturnType<typeof createMockPrisma>;
  let sectionA: string, sectionB: string;
  let studentAUserId: string, studentAId: string;
  let studentBId: string;
  let parentUserId: string, parentId: string;

  beforeEach(async () => {
    prisma = createMockPrisma();
    mockPrisma.current = prisma;

    const classId = (await prisma.class.create({ data: { name: "Grade 9", sessionId: "sess1" } })).id;
    sectionA = (await prisma.section.create({ data: { name: "A", classId } })).id;
    sectionB = (await prisma.section.create({ data: { name: "B", classId } })).id;
    const mathId = (await prisma.subject.create({ data: { name: "Math" } })).id;

    const teacherUser = await prisma.user.create({ data: { email: "t@x.com", passwordHash: "h", role: "TEACHER" } });
    const teacherId = (await prisma.teacher.create({ data: { userId: teacherUser.id, name: "Teacher", employeeCode: "T1" } })).id;

    // Exam scheduled for Section A only
    await prisma.assessment.create({
      data: { title: "Math Final", type: "EXAM", subjectId: mathId, sectionId: sectionA, createdById: teacherId, maxScore: 50, datesheetDate: new Date("2026-09-01T10:00:00") },
    });
    // Exam scheduled for Section B only
    await prisma.assessment.create({
      data: { title: "Math Final B", type: "EXAM", subjectId: mathId, sectionId: sectionB, createdById: teacherId, maxScore: 50, datesheetDate: new Date("2026-09-02T10:00:00") },
    });

    const studentAUser = await prisma.user.create({ data: { email: "sa@x.com", passwordHash: "h", role: "STUDENT" } });
    studentAUserId = studentAUser.id;
    studentAId = (await prisma.student.create({ data: { userId: studentAUserId, name: "Kid A", rollNumber: "R1", sectionId: sectionA } })).id;

    const studentBUser = await prisma.user.create({ data: { email: "sb@x.com", passwordHash: "h", role: "STUDENT" } });
    studentBId = (await prisma.student.create({ data: { userId: studentBUser.id, name: "Kid B", rollNumber: "R2", sectionId: sectionB } })).id;

    const parentUser = await prisma.user.create({ data: { email: "p@x.com", passwordHash: "h", role: "PARENT" } });
    parentUserId = parentUser.id;
    parentId = (await prisma.parent.create({ data: { userId: parentUserId, name: "Parent" } })).id;
    await prisma.parentStudentLink.create({ data: { parentId, studentId: studentAId, relation: "Father" } });
  });

  it("a student only sees their own section's exam datesheet, not another section's", async () => {
    mockSession.current = { user: { id: studentAUserId, role: "STUDENT" } };
    const res = await getStudentDatesheet();
    const body = await res.json();
    expect(body.entries.length).toBe(1);
    expect(body.entries[0].title).toBe("Math Final");
    expect(body.sectionName).toBe("A");
  });

  it("a parent can view their linked child's datesheet", async () => {
    mockSession.current = { user: { id: parentUserId, role: "PARENT" } };
    const res = await getParentDatesheet(makeUrlRequest(`http://localhost/api/parent/datesheet?studentId=${studentAId}`));
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.entries.length).toBe(1);
    expect(body.entries[0].title).toBe("Math Final");
  });

  it("a parent CANNOT view a datesheet for a student who isn't their child", async () => {
    mockSession.current = { user: { id: parentUserId, role: "PARENT" } };
    const res = await getParentDatesheet(makeUrlRequest(`http://localhost/api/parent/datesheet?studentId=${studentBId}`));
    expect(res.status).toBe(403);
  });
});
