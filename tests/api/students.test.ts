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

const { POST, GET } = await import("@/app/api/students/route");

function makeRequest(body: any) {
  return { json: async () => body } as any;
}

describe("Students API", () => {
  let prisma: ReturnType<typeof createMockPrisma>;

  beforeEach(async () => {
    prisma = createMockPrisma();
    mockPrisma.current = prisma;
    mockSession.current = { user: { id: "admin1", role: "ADMIN" } };
    await prisma.section.create({ data: { id: "sec1", name: "A", classId: "class1" } });
  });

  it("rejects TEACHER/STUDENT roles from creating a student (only SUPER_ADMIN/ADMIN can)", async () => {
    mockSession.current = { user: { id: "t1", role: "TEACHER" } };
    const res = await POST(
      makeRequest({ name: "Ali Raza", email: "ali@x.com", rollNumber: "R1", sectionId: "sec1", password: "supersecure" })
    );
    expect(res.status).toBe(401);
  });

  it("creates a student with hashed password", async () => {
    const res = await POST(
      makeRequest({ name: "Ali Raza", email: "ali@x.com", rollNumber: "R1", sectionId: "sec1", password: "supersecure" })
    );
    expect(res.status).toBe(201);
    const user = prisma.__store["user"].find((u: any) => u.email === "ali@x.com");
    expect(user.passwordHash).toBe("hashed_supersecure");
    expect(user.role).toBe("STUDENT");
  });

  it("rejects a duplicate roll number", async () => {
    await POST(makeRequest({ name: "Ali", email: "ali@x.com", rollNumber: "R1", sectionId: "sec1", password: "supersecure" }));
    const res = await POST(
      makeRequest({ name: "Sana", email: "sana@x.com", rollNumber: "R1", sectionId: "sec1", password: "supersecure" })
    );
    expect(res.status).toBe(409);
  });

  it("rejects a non-existent section", async () => {
    const res = await POST(
      makeRequest({ name: "Ali", email: "ali@x.com", rollNumber: "R1", sectionId: "nonexistent", password: "supersecure" })
    );
    expect(res.status).toBe(400);
  });

  it("GET lists students with section/class info included", async () => {
    await POST(makeRequest({ name: "Ali", email: "ali@x.com", rollNumber: "R1", sectionId: "sec1", password: "supersecure" }));
    const res = await GET();
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.students.length).toBe(1);
    expect(body.students[0].section.class).toBeDefined();
  });
});
