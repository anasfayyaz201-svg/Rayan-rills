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

const { GET: getAttendance, POST: markAttendance } = await import("@/app/api/attendance/route");
const { GET: getSections } = await import("@/app/api/sections/route");

function makeGetRequest(url: string) {
  return { url } as any;
}
function makePostRequest(body: any) {
  return { json: async () => body } as any;
}

describe("Attendance — independent per section, and scoped per teacher", () => {
  let prisma: ReturnType<typeof createMockPrisma>;
  let sectionA: string, sectionB: string;
  let teacherAUserId: string, teacherAId: string;
  let teacherBUserId: string, teacherBId: string;
  let studentInA: string, studentInB: string;

  beforeEach(async () => {
    prisma = createMockPrisma();
    mockPrisma.current = prisma;

    const classId = (await prisma.class.create({ data: { name: "Grade 9", sessionId: "sess1" } })).id;
    sectionA = (await prisma.section.create({ data: { name: "A", classId } })).id;
    sectionB = (await prisma.section.create({ data: { name: "B", classId } })).id;
    const subjectId = (await prisma.subject.create({ data: { name: "Math" } })).id;
    const subjectId2 = (await prisma.subject.create({ data: { name: "Science" } })).id;

    const teacherAUser = await prisma.user.create({ data: { email: "ta@x.com", passwordHash: "h", role: "TEACHER" } });
    teacherAUserId = teacherAUser.id;
    teacherAId = (await prisma.teacher.create({ data: { userId: teacherAUserId, name: "Teacher A", employeeCode: "TA" } })).id;
    await prisma.teacherSubjectAssignment.create({ data: { teacherId: teacherAId, subjectId, sectionId: sectionA } });

    const teacherBUser = await prisma.user.create({ data: { email: "tb@x.com", passwordHash: "h", role: "TEACHER" } });
    teacherBUserId = teacherBUser.id;
    teacherBId = (await prisma.teacher.create({ data: { userId: teacherBUserId, name: "Teacher B", employeeCode: "TB" } })).id;
    await prisma.teacherSubjectAssignment.create({ data: { teacherId: teacherBId, subjectId: subjectId2, sectionId: sectionB } });

    const studentAUser = await prisma.user.create({ data: { email: "s1@x.com", passwordHash: "h", role: "STUDENT" } });
    studentInA = (await prisma.student.create({ data: { userId: studentAUser.id, name: "Kid A", rollNumber: "R1", sectionId: sectionA } })).id;

    const studentBUser = await prisma.user.create({ data: { email: "s2@x.com", passwordHash: "h", role: "STUDENT" } });
    studentInB = (await prisma.student.create({ data: { userId: studentBUser.id, name: "Kid B", rollNumber: "R2", sectionId: sectionB } })).id;
  });

  it("Teacher A's attendance picker only shows Section A, Teacher B's only shows Section B", async () => {
    mockSession.current = { user: { id: teacherAUserId, role: "TEACHER" } };
    const resA = await getSections();
    const bodyA = await resA.json();
    expect(bodyA.sections.map((s: any) => s.id)).toEqual([sectionA]);

    mockSession.current = { user: { id: teacherBUserId, role: "TEACHER" } };
    const resB = await getSections();
    const bodyB = await resB.json();
    expect(bodyB.sections.map((s: any) => s.id)).toEqual([sectionB]);
  });

  it("marking attendance for Section A does not affect Section B's records", async () => {
    mockSession.current = { user: { id: teacherAUserId, role: "TEACHER" } };
    await markAttendance(
      makePostRequest({ date: "2026-07-18", records: [{ studentId: studentInA, status: "PRESENT" }] })
    );

    mockSession.current = { user: { id: teacherBUserId, role: "TEACHER" } };
    const resB = await getAttendance(
      makeGetRequest(`http://localhost/api/attendance?sectionId=${sectionB}&date=2026-07-18`)
    );
    const bodyB = await resB.json();
    expect(bodyB.students.length).toBe(1);
    expect(bodyB.students[0].status).toBeNull(); // Section B untouched
  });

  it("each teacher's marked attendance is correctly attributed to them individually", async () => {
    mockSession.current = { user: { id: teacherAUserId, role: "TEACHER" } };
    await markAttendance(
      makePostRequest({ date: "2026-07-18", records: [{ studentId: studentInA, status: "PRESENT" }] })
    );

    mockSession.current = { user: { id: teacherBUserId, role: "TEACHER" } };
    await markAttendance(
      makePostRequest({ date: "2026-07-18", records: [{ studentId: studentInB, status: "ABSENT" }] })
    );

    const records = prisma.__store["attendance"];
    const recordA = records.find((r: any) => r.studentId === studentInA);
    const recordB = records.find((r: any) => r.studentId === studentInB);
    expect(recordA.markedById).toBe(teacherAId);
    expect(recordA.status).toBe("PRESENT");
    expect(recordB.markedById).toBe(teacherBId);
    expect(recordB.status).toBe("ABSENT");
  });

  it("the same section on different dates keeps fully independent records", async () => {
    mockSession.current = { user: { id: teacherAUserId, role: "TEACHER" } };
    await markAttendance(
      makePostRequest({ date: "2026-07-18", records: [{ studentId: studentInA, status: "PRESENT" }] })
    );
    await markAttendance(
      makePostRequest({ date: "2026-07-19", records: [{ studentId: studentInA, status: "ABSENT" }] })
    );

    const records = prisma.__store["attendance"];
    expect(records.length).toBe(2);
    const day1 = records.find((r: any) => new Date(r.date).toISOString().slice(0, 10) === "2026-07-18");
    const day2 = records.find((r: any) => new Date(r.date).toISOString().slice(0, 10) === "2026-07-19");
    expect(day1.status).toBe("PRESENT");
    expect(day2.status).toBe("ABSENT");
  });
});
