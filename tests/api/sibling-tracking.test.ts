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

const { GET } = await import("@/app/api/students/route");

describe("Student roster — sibling tracking", () => {
  let prisma: ReturnType<typeof createMockPrisma>;

  beforeEach(async () => {
    prisma = createMockPrisma();
    mockPrisma.current = prisma;
    mockSession.current = { user: { id: "admin1", role: "ADMIN" } };

    const classId = (await prisma.class.create({ data: { name: "Grade 9", sessionId: "sess1" } })).id;
    const sectionId = (await prisma.section.create({ data: { name: "A", classId } })).id;

    const parentUser = await prisma.user.create({ data: { email: "p@x.com", passwordHash: "h", role: "PARENT" } });
    const parentId = (await prisma.parent.create({ data: { userId: parentUser.id, name: "Tariq Raza" } })).id;

    const aliUser = await prisma.user.create({ data: { email: "ali@x.com", passwordHash: "h", role: "STUDENT" } });
    const aliId = (await prisma.student.create({ data: { userId: aliUser.id, name: "Ali Raza", rollNumber: "R1", sectionId } })).id;

    const sanaUser = await prisma.user.create({ data: { email: "sana@x.com", passwordHash: "h", role: "STUDENT" } });
    const sanaId = (await prisma.student.create({ data: { userId: sanaUser.id, name: "Sana Raza", rollNumber: "R2", sectionId } })).id;

    // Unrelated student — no shared parent with Ali/Sana
    const hamzaUser = await prisma.user.create({ data: { email: "hamza@x.com", passwordHash: "h", role: "STUDENT" } });
    await prisma.student.create({ data: { userId: hamzaUser.id, name: "Hamza Tariq", rollNumber: "R3", sectionId } });

    await prisma.parentStudentLink.create({ data: { parentId, studentId: aliId, relation: "Father" } });
    await prisma.parentStudentLink.create({ data: { parentId, studentId: sanaId, relation: "Father" } });
  });

  it("two students sharing a parent are listed as each other's siblings", async () => {
    const res = await GET();
    const body = await res.json();

    const ali = body.students.find((s: any) => s.name === "Ali Raza");
    const sana = body.students.find((s: any) => s.name === "Sana Raza");

    expect(ali.siblings.length).toBe(1);
    expect(ali.siblings[0].name).toBe("Sana Raza");
    expect(sana.siblings.length).toBe(1);
    expect(sana.siblings[0].name).toBe("Ali Raza");
  });

  it("a student with no shared parent has no siblings listed", async () => {
    const res = await GET();
    const body = await res.json();
    const hamza = body.students.find((s: any) => s.name === "Hamza Tariq");
    expect(hamza.siblings.length).toBe(0);
  });
});
