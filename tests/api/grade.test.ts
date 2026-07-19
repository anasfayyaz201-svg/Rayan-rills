import { describe, it, expect, vi, beforeEach } from "vitest";
import { createMockPrisma } from "../mocks/prisma-mock";

// Hoisted mutable refs so vi.mock factories (hoisted to file top by vitest)
// can share state with the test bodies below.
const { mockPrisma, mockSession } = vi.hoisted(() => ({
  mockPrisma: { current: null as any },
  mockSession: { current: null as any },
}));

vi.mock("@/lib/prisma", () => ({
  get prisma() {
    return mockPrisma.current;
  },
}));

vi.mock("@/lib/auth", () => ({
  auth: async () => mockSession.current,
}));

// Import AFTER mocks are registered
const { POST } = await import("@/app/api/submissions/[id]/grade/route");

function makeRequest(body: any) {
  return {
    json: async () => body,
  } as any;
}

describe("POST /api/submissions/[id]/grade", () => {
  let prisma: ReturnType<typeof createMockPrisma>;
  let submissionId: string;
  let teacherId: string;
  let subjectId: string;

  beforeEach(async () => {
    prisma = createMockPrisma();
    mockPrisma.current = prisma;

    subjectId = (await prisma.subject.create({ data: { name: "Math" } })).id;
    const teacherUser = await prisma.user.create({ data: { email: "t@x.com", passwordHash: "h", role: "TEACHER" } });
    teacherId = (await prisma.teacher.create({ data: { userId: teacherUser.id, name: "Mr. T", employeeCode: "T1" } })).id;
    await prisma.teacherSubjectAssignment.create({ data: { teacherId, subjectId, sectionId: "sec1" } });

    const studentUser = await prisma.user.create({ data: { email: "s@x.com", passwordHash: "h", role: "STUDENT" } });
    const studentId = (await prisma.student.create({ data: { userId: studentUser.id, name: "Stu", rollNumber: "R1", sectionId: "sec1" } })).id;

    const assessmentId = (await prisma.assessment.create({
      data: { title: "Quiz 1", type: "QUIZ", subjectId, createdById: teacherId, maxScore: 20 },
    })).id;

    submissionId = (await prisma.submission.create({
      data: { assessmentId, studentId, status: "SUBMITTED" },
    })).id;

    mockSession.current = { user: { id: teacherUser.id, role: "TEACHER" } };
  });

  it("rejects unauthenticated requests", async () => {
    mockSession.current = null;
    const res = await POST(makeRequest({ score: 15 }), { params: Promise.resolve({ id: submissionId }) });
    expect(res.status).toBe(401);
  });

  it("rejects a score above maxScore", async () => {
    const res = await POST(makeRequest({ score: 25 }), { params: Promise.resolve({ id: submissionId }) });
    expect(res.status).toBe(400);
  });

  it("rejects grading by a teacher not assigned to the subject", async () => {
    const otherTeacherUser = await prisma.user.create({ data: { email: "other@x.com", passwordHash: "h", role: "TEACHER" } });
    await prisma.teacher.create({ data: { userId: otherTeacherUser.id, name: "Other", employeeCode: "T2" } });
    mockSession.current = { user: { id: otherTeacherUser.id, role: "TEACHER" } };

    const res = await POST(makeRequest({ score: 15 }), { params: Promise.resolve({ id: submissionId }) });
    expect(res.status).toBe(403);
  });

  it("grades a valid submission successfully", async () => {
    const res = await POST(makeRequest({ score: 18, remarks: "Good job" }), { params: Promise.resolve({ id: submissionId }) });
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.submission.status).toBe("GRADED");
    expect(body.submission.score).toBe(18);
  });

  it("marks a student absent with no score required", async () => {
    const res = await POST(makeRequest({ absent: true }), { params: Promise.resolve({ id: submissionId }) });
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.submission.status).toBe("MISSING");
    expect(body.submission.score).toBeNull();
  });

  it("rejects a request with neither score nor absent", async () => {
    const res = await POST(makeRequest({ remarks: "no score given" }), { params: Promise.resolve({ id: submissionId }) });
    expect(res.status).toBe(400);
  });

  it("allows entering a real score after a student was marked absent (overrides it)", async () => {
    await POST(makeRequest({ absent: true }), { params: Promise.resolve({ id: submissionId }) });
    const res = await POST(makeRequest({ score: 15 }), { params: Promise.resolve({ id: submissionId }) });
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.submission.status).toBe("GRADED");
    expect(body.submission.score).toBe(15);

    // Correcting an absent-marking should also leave an audit trail
    const history = prisma.__store["gradeHistory"];
    expect(history.length).toBe(1);
    expect(history[0].oldScore).toBeNull();
    expect(history[0].newScore).toBe(15);
  });

  it("records a GradeHistory entry when re-grading", async () => {
    await POST(makeRequest({ score: 15 }), { params: Promise.resolve({ id: submissionId }) });
    await POST(makeRequest({ score: 18, reason: "Recount" }), { params: Promise.resolve({ id: submissionId }) });

    const history = prisma.__store["gradeHistory"];
    expect(history.length).toBe(1);
    expect(history[0].oldScore).toBe(15);
    expect(history[0].newScore).toBe(18);
  });

  it("creates a notification for the student when graded", async () => {
    await POST(makeRequest({ score: 18 }), { params: Promise.resolve({ id: submissionId }) });
    const notifications = prisma.__store["notification"];
    expect(notifications.length).toBe(1);
  });
});
