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

const { GET, POST } = await import("@/app/api/admins/route");

function makeRequest(body: any) {
  return { json: async () => body } as any;
}

describe("Admin account management — Super Admin only", () => {
  let prisma: ReturnType<typeof createMockPrisma>;

  beforeEach(async () => {
    prisma = createMockPrisma();
    mockPrisma.current = prisma;
  });

  it("Super Admin can create a new Admin account", async () => {
    mockSession.current = { user: { id: "sa1", role: "SUPER_ADMIN" } };
    const res = await POST(
      makeRequest({ name: "Front Desk Admin", email: "admin@ledger.school", password: "supersecure" })
    );
    expect(res.status).toBe(201);
    const user = prisma.__store["user"].find((u: any) => u.email === "admin@ledger.school");
    expect(user.role).toBe("ADMIN");
    expect(user.passwordHash).toBe("hashed_supersecure");
  });

  it("a plain Admin CANNOT create another Admin account", async () => {
    mockSession.current = { user: { id: "a1", role: "ADMIN" } };
    const res = await POST(
      makeRequest({ name: "Sneaky Admin", email: "sneaky@ledger.school", password: "supersecure" })
    );
    expect(res.status).toBe(401);
  });

  it("a Teacher cannot create an Admin account", async () => {
    mockSession.current = { user: { id: "t1", role: "TEACHER" } };
    const res = await POST(
      makeRequest({ name: "Sneaky Admin", email: "sneaky2@ledger.school", password: "supersecure" })
    );
    expect(res.status).toBe(401);
  });

  it("rejects a duplicate email", async () => {
    mockSession.current = { user: { id: "sa1", role: "SUPER_ADMIN" } };
    await prisma.user.create({ data: { email: "dup@ledger.school", passwordHash: "x", role: "ADMIN" } });
    const res = await POST(
      makeRequest({ name: "Dup Admin", email: "dup@ledger.school", password: "supersecure" })
    );
    expect(res.status).toBe(409);
  });

  it("a plain Admin cannot even list other admins", async () => {
    mockSession.current = { user: { id: "a1", role: "ADMIN" } };
    const res = await GET();
    expect(res.status).toBe(401);
  });

  it("Super Admin can list all admins", async () => {
    mockSession.current = { user: { id: "sa1", role: "SUPER_ADMIN" } };
    await POST(makeRequest({ name: "Admin One", email: "one@ledger.school", password: "supersecure" }));
    await POST(makeRequest({ name: "Admin Two", email: "two@ledger.school", password: "supersecure" }));

    const res = await GET();
    const body = await res.json();
    expect(body.admins.length).toBe(2);
  });
});
