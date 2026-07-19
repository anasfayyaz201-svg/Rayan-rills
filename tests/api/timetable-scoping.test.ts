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

const { GET: getTimetable, POST: createEntry } = await import("@/app/api/timetable/route");
const { GET: getTeacherTimetable } = await import("@/app/api/teacher/timetable/route");
const { GET: getStudentTimetable } = await import("@/app/api/student/timetable/route");

function makeGetRequest(url: string) {
  return { url } as any;
}
function makePostRequest(body: any) {
  return { json: async () => body } as any;
}

describe("Timetable — each section has its own independent schedule", () => {
  let prisma: ReturnType<typeof createMockPrisma>;
  let sectionA: string, sectionB: string;
  let mathId: string, englishId: string, scienceId: string;
  let teacherAUserId: string, teacherAId: string;
  let studentInAUserId: string;

  beforeEach(async () => {
    prisma = createMockPrisma();
    mockPrisma.current = prisma;

    const classId = (await prisma.class.create({ data: { name: "Grade 9", sessionId: "sess1" } })).id;
    sectionA = (await prisma.section.create({ data: { name: "A", classId } })).id;
    sectionB = (await prisma.section.create({ data: { name: "B", classId } })).id;

    mathId = (await prisma.subject.create({ data: { name: "Math" } })).id;
    englishId = (await prisma.subject.create({ data: { name: "English" } })).id;
    scienceId = (await prisma.subject.create({ data: { name: "Science" } })).id;

    const teacherAUser = await prisma.user.create({ data: { email: "ta@x.com", passwordHash: "h", role: "TEACHER" } });
    teacherAUserId = teacherAUser.id;
    teacherAId = (await prisma.teacher.create({ data: { userId: teacherAUserId, name: "Teacher A", employeeCode: "TA" } })).id;
    await prisma.teacherSubjectAssignment.create({ data: { teacherId: teacherAId, subjectId: mathId, sectionId: sectionA } });

    const studentInAUser = await prisma.user.create({ data: { email: "s1@x.com", passwordHash: "h", role: "STUDENT" } });
    studentInAUserId = studentInAUser.id;
    await prisma.student.create({ data: { userId: studentInAUserId, name: "Kid A", rollNumber: "R1", sectionId: sectionA } });

    mockSession.current = { user: { id: "admin1", role: "ADMIN" } };
  });

  it("Section A and Section B can each have their own period at the exact same day/time", async () => {
    const resA = await createEntry(
      makePostRequest({ sectionId: sectionA, subjectId: mathId, dayOfWeek: 1, startTime: "08:00", endTime: "08:45" })
    );
    const resB = await createEntry(
      makePostRequest({ sectionId: sectionB, subjectId: englishId, dayOfWeek: 1, startTime: "08:00", endTime: "08:45" })
    );
    expect(resA.status).toBe(201);
    expect(resB.status).toBe(201);
  });

  it("blocks double-booking the SAME section at the same day/time", async () => {
    await createEntry(
      makePostRequest({ sectionId: sectionA, subjectId: mathId, dayOfWeek: 1, startTime: "08:00", endTime: "08:45" })
    );
    const res = await createEntry(
      makePostRequest({ sectionId: sectionA, subjectId: englishId, dayOfWeek: 1, startTime: "08:00", endTime: "08:45" })
    );
    expect(res.status).toBe(409);
  });

  it("GET returns only the requested section's periods, not other sections'", async () => {
    await createEntry(makePostRequest({ sectionId: sectionA, subjectId: mathId, dayOfWeek: 1, startTime: "08:00", endTime: "08:45" }));
    await createEntry(makePostRequest({ sectionId: sectionA, subjectId: englishId, dayOfWeek: 2, startTime: "09:00", endTime: "09:45" }));
    await createEntry(makePostRequest({ sectionId: sectionB, subjectId: scienceId, dayOfWeek: 1, startTime: "08:00", endTime: "08:45" }));

    const resA = await getTimetable(makeGetRequest(`http://localhost/api/timetable?sectionId=${sectionA}`));
    const bodyA = await resA.json();
    expect(bodyA.entries.length).toBe(2);
    expect(bodyA.entries.every((e: any) => e.subject.name !== "Science")).toBe(true);

    const resB = await getTimetable(makeGetRequest(`http://localhost/api/timetable?sectionId=${sectionB}`));
    const bodyB = await resB.json();
    expect(bodyB.entries.length).toBe(1);
    expect(bodyB.entries[0].subject.name).toBe("Science");
  });

  it("a teacher's own timetable only shows periods for sections/subjects they actually teach", async () => {
    // Section A gets Math (taught by Teacher A) and English (taught by nobody assigned)
    await createEntry(makePostRequest({ sectionId: sectionA, subjectId: mathId, dayOfWeek: 1, startTime: "08:00", endTime: "08:45" }));
    await createEntry(makePostRequest({ sectionId: sectionA, subjectId: englishId, dayOfWeek: 1, startTime: "08:45", endTime: "09:30" }));
    // Section B gets Science, Teacher A doesn't teach this at all
    await createEntry(makePostRequest({ sectionId: sectionB, subjectId: scienceId, dayOfWeek: 1, startTime: "08:00", endTime: "08:45" }));

    mockSession.current = { user: { id: teacherAUserId, role: "TEACHER" } };
    const res = await getTeacherTimetable();
    const body = await res.json();
    expect(body.entries.length).toBe(1);
    expect(body.entries[0].subject.name).toBe("Math");
    expect(body.entries[0].section.name).toBe("A");
  });

  it("a student's timetable only shows their own section's periods", async () => {
    await createEntry(makePostRequest({ sectionId: sectionA, subjectId: mathId, dayOfWeek: 1, startTime: "08:00", endTime: "08:45" }));
    await createEntry(makePostRequest({ sectionId: sectionB, subjectId: scienceId, dayOfWeek: 1, startTime: "08:00", endTime: "08:45" }));

    mockSession.current = { user: { id: studentInAUserId, role: "STUDENT" } };
    const res = await getStudentTimetable();
    const body = await res.json();
    expect(body.entries.length).toBe(1);
    expect(body.entries[0].subject.name).toBe("Math");
  });
});
