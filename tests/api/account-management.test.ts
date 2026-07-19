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
vi.mock("bcryptjs", () => ({ default: { hash: async (pw: string) => `hashed_${pw}` } }));

const { POST: resetStudentPassword } = await import("@/app/api/students/[id]/password/route");
const { POST: resetTeacherPassword } = await import("@/app/api/teachers/[id]/password/route");
const { POST: deactivateTeacher } = await import("@/app/api/teachers/[id]/deactivate/route");

function makeRequest(body: any) {
  return { json: async () => body } as any;
}

describe("Password reset and account removal — Students & Teachers", () => {
  let prisma: ReturnType<typeof createMockPrisma>;
  let studentId: string, studentUserId: string;
  let teacherId: string, teacherUserId: string;

  beforeEach(async () => {
    prisma = createMockPrisma();
    mockPrisma.current = prisma;

    const studentUser = await prisma.user.create({ data: { email: "s@x.com", passwordHash: "old_hash", role: "STUDENT" } });
    studentUserId = studentUser.id;
    studentId = (await prisma.student.create({ data: { userId: studentUserId, name: "Kid", rollNumber: "R1", sectionId: "sec1" } })).id;

    const teacherUser = await prisma.user.create({ data: { email: "t@x.com", passwordHash: "old_hash", role: "TEACHER" } });
    teacherUserId = teacherUser.id;
    teacherId = (await prisma.teacher.create({ data: { userId: teacherUserId, name: "Teacher", employeeCode: "T1" } })).id;

    mockSession.current = { user: { id: "admin1", role: "ADMIN" } };
  });

  it("admin can reset a student's password", async () => {
    const res = await resetStudentPassword(makeRequest({ password: "newsecurepass" }), {
      params: Promise.resolve({ id: studentId }),
    });
    expect(res.status).toBe(200);
    const user = prisma.__store["user"].find((u: any) => u.id === studentUserId);
    expect(user.passwordHash).toBe("hashed_newsecurepass");
  });

  it("rejects a student password reset with a short password", async () => {
    const res = await resetStudentPassword(makeRequest({ password: "short" }), {
      params: Promise.resolve({ id: studentId }),
    });
    expect(res.status).toBe(400);
  });

  it("a teacher (non-admin) cannot reset another user's password", async () => {
    mockSession.current = { user: { id: "t1", role: "TEACHER" } };
    const res = await resetStudentPassword(makeRequest({ password: "newsecurepass" }), {
      params: Promise.resolve({ id: studentId }),
    });
    expect(res.status).toBe(401);
  });

  it("admin can reset a teacher's password", async () => {
    const res = await resetTeacherPassword(makeRequest({ password: "newsecurepass" }), {
      params: Promise.resolve({ id: teacherId }),
    });
    expect(res.status).toBe(200);
    const user = prisma.__store["user"].find((u: any) => u.id === teacherUserId);
    expect(user.passwordHash).toBe("hashed_newsecurepass");
  });

  it("admin can deactivate (remove) a teacher", async () => {
    const res = await deactivateTeacher(makeRequest(null), { params: Promise.resolve({ id: teacherId }) });
    expect(res.status).toBe(200);
    const teacher = prisma.__store["teacher"].find((t: any) => t.id === teacherId);
    const user = prisma.__store["user"].find((u: any) => u.id === teacherUserId);
    expect(teacher.status).toBe("ARCHIVED");
    expect(user.status).toBe("ARCHIVED");
  });

  it("a teacher cannot deactivate another teacher", async () => {
    mockSession.current = { user: { id: "t1", role: "TEACHER" } };
    const res = await deactivateTeacher(makeRequest(null), { params: Promise.resolve({ id: teacherId }) });
    expect(res.status).toBe(401);
  });
});
