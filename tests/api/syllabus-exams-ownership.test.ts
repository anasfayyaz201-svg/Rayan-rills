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

const { POST: createSyllabus } = await import("@/app/api/syllabus/route");
const { PATCH: patchSyllabus } = await import("@/app/api/syllabus/[id]/route");
const { GET: getAssessments, POST: createAssessment } = await import("@/app/api/assessments/route");

function makeRequest(body: any) {
  return { json: async () => body } as any;
}

describe("Syllabus and Exams — teachers can only touch subjects they teach", () => {
  let prisma: ReturnType<typeof createMockPrisma>;
  let mathId: string, biologyId: string;
  let sectionA: string;
  let mathTeacherUserId: string, mathTeacherId: string;
  let biologyTeacherUserId: string, biologyTeacherId: string;

  beforeEach(async () => {
    prisma = createMockPrisma();
    mockPrisma.current = prisma;

    const classId = (await prisma.class.create({ data: { name: "Grade 9", sessionId: "sess1" } })).id;
    sectionA = (await prisma.section.create({ data: { name: "A", classId } })).id;
    mathId = (await prisma.subject.create({ data: { name: "Math" } })).id;
    biologyId = (await prisma.subject.create({ data: { name: "Biology" } })).id;

    const mathTeacherUser = await prisma.user.create({ data: { email: "mt@x.com", passwordHash: "h", role: "TEACHER" } });
    mathTeacherUserId = mathTeacherUser.id;
    mathTeacherId = (await prisma.teacher.create({ data: { userId: mathTeacherUserId, name: "Math Teacher", employeeCode: "T1" } })).id;
    await prisma.teacherSubjectAssignment.create({ data: { teacherId: mathTeacherId, subjectId: mathId, sectionId: sectionA } });

    const biologyTeacherUser = await prisma.user.create({ data: { email: "bt@x.com", passwordHash: "h", role: "TEACHER" } });
    biologyTeacherUserId = biologyTeacherUser.id;
    biologyTeacherId = (await prisma.teacher.create({ data: { userId: biologyTeacherUserId, name: "Biology Teacher", employeeCode: "T2" } })).id;
    await prisma.teacherSubjectAssignment.create({ data: { teacherId: biologyTeacherId, subjectId: biologyId, sectionId: sectionA } });
  });

  it("a teacher can add a syllabus topic for a subject they teach", async () => {
    mockSession.current = { user: { id: mathTeacherUserId, role: "TEACHER" } };
    const res = await createSyllabus(makeRequest({ subjectId: mathId, title: "Algebra basics" }));
    expect(res.status).toBe(201);
  });

  it("a teacher CANNOT add a syllabus topic for a subject they don't teach", async () => {
    mockSession.current = { user: { id: mathTeacherUserId, role: "TEACHER" } };
    const res = await createSyllabus(makeRequest({ subjectId: biologyId, title: "Cell structure" }));
    expect(res.status).toBe(403);
  });

  it("a teacher CANNOT mark another subject's syllabus topic complete", async () => {
    mockSession.current = { user: { id: biologyTeacherUserId, role: "TEACHER" } };
    const createRes = await createSyllabus(makeRequest({ subjectId: biologyId, title: "Cell structure" }));
    const { item } = await createRes.json();

    mockSession.current = { user: { id: mathTeacherUserId, role: "TEACHER" } };
    const res = await patchSyllabus(makeRequest({ isCompleted: true }), { params: Promise.resolve({ id: item.id }) });
    expect(res.status).toBe(403);
  });

  it("a teacher can create an assessment for a subject+section they teach", async () => {
    mockSession.current = { user: { id: mathTeacherUserId, role: "TEACHER" } };
    const res = await createAssessment(
      makeRequest({ title: "Quiz 1", type: "QUIZ", subjectId: mathId, sectionId: sectionA, maxScore: 20 })
    );
    expect(res.status).toBe(201);
  });

  it("a teacher CANNOT create an assessment for a subject they don't teach", async () => {
    mockSession.current = { user: { id: mathTeacherUserId, role: "TEACHER" } };
    const res = await createAssessment(
      makeRequest({ title: "Sneaky quiz", type: "QUIZ", subjectId: biologyId, sectionId: sectionA, maxScore: 20 })
    );
    expect(res.status).toBe(403);
  });

  it("a teacher's assessment list only shows assessments THEY created, not other teachers'", async () => {
    mockSession.current = { user: { id: mathTeacherUserId, role: "TEACHER" } };
    await createAssessment(makeRequest({ title: "Math Quiz", type: "QUIZ", subjectId: mathId, sectionId: sectionA, maxScore: 20 }));

    mockSession.current = { user: { id: biologyTeacherUserId, role: "TEACHER" } };
    await createAssessment(makeRequest({ title: "Biology Quiz", type: "QUIZ", subjectId: biologyId, sectionId: sectionA, maxScore: 20 }));

    mockSession.current = { user: { id: mathTeacherUserId, role: "TEACHER" } };
    const res = await getAssessments({ url: "http://localhost/api/assessments" } as any);
    const body = await res.json();
    expect(body.assessments.length).toBe(1);
    expect(body.assessments[0].title).toBe("Math Quiz");
  });

  it("an admin sees assessments from every teacher", async () => {
    mockSession.current = { user: { id: mathTeacherUserId, role: "TEACHER" } };
    await createAssessment(makeRequest({ title: "Math Quiz", type: "QUIZ", subjectId: mathId, sectionId: sectionA, maxScore: 20 }));
    mockSession.current = { user: { id: biologyTeacherUserId, role: "TEACHER" } };
    await createAssessment(makeRequest({ title: "Biology Quiz", type: "QUIZ", subjectId: biologyId, sectionId: sectionA, maxScore: 20 }));

    mockSession.current = { user: { id: "admin1", role: "ADMIN" } };
    const res = await getAssessments({ url: "http://localhost/api/assessments" } as any);
    const body = await res.json();
    expect(body.assessments.length).toBe(2);
  });
});

