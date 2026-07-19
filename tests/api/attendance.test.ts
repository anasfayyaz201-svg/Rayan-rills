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

const { POST, GET } = await import("@/app/api/attendance/route");

function makeRequest(body: any, url = "http://localhost/api/attendance") {
  return { json: async () => body, url } as any;
}

describe("Attendance API", () => {
  let prisma: ReturnType<typeof createMockPrisma>;
  let teacherId: string;
  let studentId: string;

  beforeEach(async () => {
    prisma = createMockPrisma();
    mockPrisma.current = prisma;

    const teacherUser = await prisma.user.create({ data: { email: "t@x.com", passwordHash: "h", role: "TEACHER" } });
    teacherId = (await prisma.teacher.create({ data: { userId: teacherUser.id, name: "Mr. T", employeeCode: "T1" } })).id;
    mockSession.current = { user: { id: teacherUser.id, role: "TEACHER" } };

    const studentUser = await prisma.user.create({ data: { email: "s@x.com", passwordHash: "h", role: "STUDENT" } });
    studentId = (await prisma.student.create({ data: { userId: studentUser.id, name: "Stu", rollNumber: "R1", sectionId: "sec1" } })).id;
  });

  it("rejects unauthenticated requests", async () => {
    mockSession.current = null;
    const res = await POST(makeRequest({ date: "2026-07-18", records: [] }));
    expect(res.status).toBe(401);
  });

  it("marks attendance and creates a real Attendance row", async () => {
    const res = await POST(
      makeRequest({ date: "2026-07-18", records: [{ studentId, status: "PRESENT" }] })
    );
    expect(res.status).toBe(200);
    const records = prisma.__store["attendance"];
    expect(records.length).toBe(1);
    expect(records[0].status).toBe("PRESENT");
    expect(records[0].markedById).toBe(teacherId);
  });

  it("upserts (does not duplicate) when marking the same student+date twice", async () => {
    await POST(makeRequest({ date: "2026-07-18", records: [{ studentId, status: "PRESENT" }] }));
    await POST(makeRequest({ date: "2026-07-18", records: [{ studentId, status: "ABSENT" }] }));

    const records = prisma.__store["attendance"];
    expect(records.length).toBe(1);
    expect(records[0].status).toBe("ABSENT");
  });

  it("GET returns per-student status for the given section and date", async () => {
    await POST(makeRequest({ date: "2026-07-18", records: [{ studentId, status: "PRESENT" }] }));

    const res = await GET(makeRequest(null, "http://localhost/api/attendance?sectionId=sec1&date=2026-07-18"));
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.students.length).toBe(1);
    expect(body.students[0].status).toBe("PRESENT");
  });
});
