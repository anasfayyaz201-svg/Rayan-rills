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

const { POST: createAssessment, GET: getAssessments } = await import("@/app/api/assessments/route");
const { PATCH: patchAssessment, DELETE: deleteAssessment, GET: getOneAssessment } = await import(
  "@/app/api/assessments/[id]/route"
);
const { GET: getSectionAssignments } = await import("@/app/api/sections/[id]/assignments/route");

function makeRequest(body: any) {
  return { json: async () => body } as any;
}

describe("Admin datesheet builder", () => {
  let prisma: ReturnType<typeof createMockPrisma>;
  let sectionA: string;
  let mathId: string, biologyId: string, chemistryId: string;
  let mathTeacherUserId: string, mathTeacherId: string;
  let biologyTeacherUserId: string, biologyTeacherId: string;
  let studentUserId: string;

  beforeEach(async () => {
    prisma = createMockPrisma();
    mockPrisma.current = prisma;

    const classId = (await prisma.class.create({ data: { name: "Grade 9", sessionId: "sess1" } })).id;
    sectionA = (await prisma.section.create({ data: { name: "A", classId } })).id;
    mathId = (await prisma.subject.create({ data: { name: "Math" } })).id;
    biologyId = (await prisma.subject.create({ data: { name: "Biology" } })).id;
    chemistryId = (await prisma.subject.create({ data: { name: "Chemistry" } })).id; // nobody teaches this in Section A

    const mathTeacherUser = await prisma.user.create({ data: { email: "mt@x.com", passwordHash: "h", role: "TEACHER" } });
    mathTeacherUserId = mathTeacherUser.id;
    mathTeacherId = (await prisma.teacher.create({ data: { userId: mathTeacherUserId, name: "Math Teacher", employeeCode: "T1" } })).id;
    await prisma.teacherSubjectAssignment.create({ data: { teacherId: mathTeacherId, subjectId: mathId, sectionId: sectionA } });

    const biologyTeacherUser = await prisma.user.create({ data: { email: "bt@x.com", passwordHash: "h", role: "TEACHER" } });
    biologyTeacherUserId = biologyTeacherUser.id;
    biologyTeacherId = (await prisma.teacher.create({ data: { userId: biologyTeacherUserId, name: "Biology Teacher", employeeCode: "T2" } })).id;
    await prisma.teacherSubjectAssignment.create({ data: { teacherId: biologyTeacherId, subjectId: biologyId, sectionId: sectionA } });

    const studentUser = await prisma.user.create({ data: { email: "s@x.com", passwordHash: "h", role: "STUDENT" } });
    studentUserId = studentUser.id;
    await prisma.student.create({ data: { userId: studentUserId, name: "Kid", rollNumber: "R1", sectionId: sectionA } });

    mockSession.current = { user: { id: "admin1", role: "ADMIN" } };
  });

  it("lists which subjects (and teachers) are actually taught in a section", async () => {
    const res = await getSectionAssignments({} as any, { params: Promise.resolve({ id: sectionA }) });
    const body = await res.json();
    const subjectNames = body.assignments.map((a: any) => a.subjectName).sort();
    expect(subjectNames).toEqual(["Biology", "Math"]);
  });

  it("admin creating a datesheet row auto-attributes it to the correct teacher", async () => {
    const res = await createAssessment(
      makeRequest({
        title: "Math Mid-Term",
        type: "EXAM",
        subjectId: mathId,
        sectionId: sectionA,
        maxScore: 50,
        datesheetDate: "2026-09-01T10:00",
      })
    );
    expect(res.status).toBe(201);
    const { assessment } = await res.json();
    expect(assessment.createdById).toBe(mathTeacherId);
  });

  it("a different subject in the same section correctly attributes to its own teacher", async () => {
    const mathRes = await createAssessment(
      makeRequest({ title: "Math Exam", type: "EXAM", subjectId: mathId, sectionId: sectionA, maxScore: 50 })
    );
    const bioRes = await createAssessment(
      makeRequest({ title: "Biology Exam", type: "EXAM", subjectId: biologyId, sectionId: sectionA, maxScore: 50 })
    );
    const { assessment: mathExam } = await mathRes.json();
    const { assessment: bioExam } = await bioRes.json();
    expect(mathExam.createdById).toBe(mathTeacherId);
    expect(bioExam.createdById).toBe(biologyTeacherId);
  });

  it("blocks scheduling an exam for a subject nobody teaches in that section", async () => {
    const res = await createAssessment(
      makeRequest({ title: "Chemistry Exam", type: "EXAM", subjectId: chemistryId, sectionId: sectionA, maxScore: 50 })
    );
    expect(res.status).toBe(400);
  });

  it("each teacher sees the exam auto-attributed to them in their own Quizzes & Exams list", async () => {
    await createAssessment(makeRequest({ title: "Math Exam", type: "EXAM", subjectId: mathId, sectionId: sectionA, maxScore: 50 }));
    await createAssessment(makeRequest({ title: "Biology Exam", type: "EXAM", subjectId: biologyId, sectionId: sectionA, maxScore: 50 }));

    mockSession.current = { user: { id: mathTeacherUserId, role: "TEACHER" } };
    const mathTeacherRes = await getAssessments({ url: "http://localhost/api/assessments" } as any);
    const mathTeacherBody = await mathTeacherRes.json();
    expect(mathTeacherBody.assessments.length).toBe(1);
    expect(mathTeacherBody.assessments[0].title).toBe("Math Exam");

    mockSession.current = { user: { id: biologyTeacherUserId, role: "TEACHER" } };
    const bioTeacherRes = await getAssessments({ url: "http://localhost/api/assessments" } as any);
    const bioTeacherBody = await bioTeacherRes.json();
    expect(bioTeacherBody.assessments.length).toBe(1);
    expect(bioTeacherBody.assessments[0].title).toBe("Biology Exam");
  });

  it("editing a datesheet row's subject re-resolves the correct teacher", async () => {
    mockSession.current = { user: { id: "admin1", role: "ADMIN" } };
    const createRes = await createAssessment(
      makeRequest({ title: "Exam", type: "EXAM", subjectId: mathId, sectionId: sectionA, maxScore: 50 })
    );
    const { assessment } = await createRes.json();
    expect(assessment.createdById).toBe(mathTeacherId);

    const patchRes = await patchAssessment(makeRequest({ subjectId: biologyId }), {
      params: Promise.resolve({ id: assessment.id }),
    });
    expect(patchRes.status).toBe(200);
    const { assessment: updated } = await patchRes.json();
    expect(updated.createdById).toBe(biologyTeacherId);
  });

  it("deleting a datesheet row also removes its submissions", async () => {
    const createRes = await createAssessment(
      makeRequest({ title: "Exam", type: "EXAM", subjectId: mathId, sectionId: sectionA, maxScore: 50 })
    );
    const { assessment } = await createRes.json();
    expect(prisma.__store["submission"].length).toBe(1);

    const res = await deleteAssessment(makeRequest(null), { params: Promise.resolve({ id: assessment.id }) });
    expect(res.status).toBe(200);
    expect(prisma.__store["submission"].length).toBe(0);
    expect(prisma.__store["assessment"].length).toBe(0);
  });

  it("a non-admin cannot edit or delete a datesheet row", async () => {
    const createRes = await createAssessment(
      makeRequest({ title: "Exam", type: "EXAM", subjectId: mathId, sectionId: sectionA, maxScore: 50 })
    );
    const { assessment } = await createRes.json();

    mockSession.current = { user: { id: mathTeacherUserId, role: "TEACHER" } };
    const patchRes = await patchAssessment(makeRequest({ maxScore: 100 }), { params: Promise.resolve({ id: assessment.id }) });
    expect(patchRes.status).toBe(401);

    const deleteRes = await deleteAssessment(makeRequest(null), { params: Promise.resolve({ id: assessment.id }) });
    expect(deleteRes.status).toBe(401);
  });

  it("the datesheet row's date and subject show up correctly when fetched by id (for grading view)", async () => {
    const createRes = await createAssessment(
      makeRequest({
        title: "Math Mid-Term",
        type: "EXAM",
        subjectId: mathId,
        sectionId: sectionA,
        maxScore: 50,
        datesheetDate: "2026-09-01T10:00",
      })
    );
    const { assessment } = await createRes.json();

    const res = await getOneAssessment(makeRequest(null), { params: Promise.resolve({ id: assessment.id }) });
    const body = await res.json();
    expect(body.assessment.subject.name).toBe("Math");
    expect(body.assessment.section.name).toBe("A");
    expect(body.assessment.submissions.length).toBe(1);
  });
});
