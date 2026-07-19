import { describe, it, expect, vi, beforeEach } from "vitest";
import { createMockPrisma } from "../mocks/prisma-mock";

const { mockPrisma } = vi.hoisted(() => ({ mockPrisma: { current: null as any } }));

vi.mock("@/lib/prisma", () => ({
  get prisma() {
    return mockPrisma.current;
  },
}));

vi.mock("bcryptjs", () => ({
  default: {
    hash: async (pw: string) => `hashed_${pw}`,
    compare: async (pw: string, hash: string) => hash === `hashed_${pw}`,
  },
}));

const { POST } = await import("@/app/api/auth/signup/route");

function makeRequest(body: any) {
  return { json: async () => body } as any;
}

describe("POST /api/auth/signup", () => {
  let prisma: ReturnType<typeof createMockPrisma>;

  beforeEach(() => {
    prisma = createMockPrisma();
    mockPrisma.current = prisma;
  });

  it("creates a Super Admin user on valid signup", async () => {
    const res = await POST(
      makeRequest({
        schoolName: "Greenview High",
        name: "Aisha Khan",
        email: "aisha@school.edu",
        password: "supersecure123",
      })
    );
    expect(res.status).toBe(201);
    const user = prisma.__store["user"][0];
    expect(user.role).toBe("SUPER_ADMIN");
    expect(user.passwordHash).toBe("hashed_supersecure123");
    const superAdmin = prisma.__store["superAdmin"][0];
    expect(superAdmin.name).toBe("Aisha Khan");
  });

  it("rejects a duplicate email", async () => {
    await prisma.user.create({ data: { email: "dup@school.edu", passwordHash: "x", role: "SUPER_ADMIN" } });
    const res = await POST(
      makeRequest({ schoolName: "Test School", name: "Yasmin", email: "dup@school.edu", password: "supersecure123" })
    );
    expect(res.status).toBe(409);
  });

  it("rejects a password under 8 characters", async () => {
    const res = await POST(
      makeRequest({ schoolName: "Test School", name: "Yasmin", email: "short@school.edu", password: "short" })
    );
    expect(res.status).toBe(400);
  });

  it("rejects an invalid email format", async () => {
    const res = await POST(
      makeRequest({ schoolName: "Test School", name: "Yasmin", email: "not-an-email", password: "supersecure123" })
    );
    expect(res.status).toBe(400);
  });
});
