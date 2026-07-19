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

const { GET: getSummary } = await import("@/app/api/teacher/summary/route");

describe("Teacher dashboard summary — pending grading reflects the real in-person workflow", () => {
  let prisma: ReturnType<typeof createMockPrisma>;

  beforeEach(async () => {
    prisma = createMockPrisma();
    mockPrisma.current = prisma;

    const classId = (await prisma.class.create({ data: { name: "Grade 9", sessionId: "sess1" } })).id;
    const sectionId = (await prisma.section.create({ data: { name: "A", classId } })).id;
    const subjectId = (await prisma.subject.create({ data: { name: "Math" } })).id;

    const teacherUser = await prisma.user.create({ data: { email: "t@x.com", passwordHash: "h", role: "TEACHER" } });
    const teacherId = (await prisma.teacher.create({ data: { userId: teacherUser.id, name: "Teacher", employeeCode: "T1" } })).id;
    await prisma.teacherSubjectAssignment.create({ data: { teacherId, subjectId, sectionId } });

    const assessmentId = (
      await prisma.assessment.create({ data: { title: "Quiz 1", type: "QUIZ", subjectId, createdById: teacherId, maxScore: 20 } })
    ).id;

    // 3 students, none graded yet — this is the real starting state for an
    // in-person assessment, since there's no separate "submitted" step.
    for (let i = 0; i < 3; i++) {
      const studentUser = await prisma.user.create({ data: { email: `s${i}@x.com`, passwordHash: "h", role: "STUDENT" } });
      const studentId = (
        await prisma.student.create({ data: { userId: studentUser.id, name: `Kid ${i}`, rollNumber: `R${i}`, sectionId } })
      ).id;
      await prisma.submission.create({ data: { assessmentId, studentId, status: "NOT_SUBMITTED" } });
    }

    mockSession.current = { user: { id: teacherUser.id, role: "TEACHER" } };
  });

  it("shows ungraded (NOT_SUBMITTED) submissions as pending grading", async () => {
    const res = await getSummary();
    const body = await res.json();
    expect(body.pendingGrading).toBe(3);
  });

  it("pending grading count drops as submissions get graded", async () => {
    const submissions = prisma.__store["submission"];
    submissions[0].status = "GRADED";

    const res = await getSummary();
    const body = await res.json();
    expect(body.pendingGrading).toBe(2);
  });

  it("a submission marked absent (MISSING) no longer counts as pending", async () => {
    const submissions = prisma.__store["submission"];
    submissions[0].status = "MISSING";

    const res = await getSummary();
    const body = await res.json();
    expect(body.pendingGrading).toBe(2);
  });
});
