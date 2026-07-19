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
vi.mock("bcryptjs", () => ({
  default: { hash: async (pw: string) => `hashed_${pw}` },
}));

const { POST } = await import("@/app/api/admissions/[id]/enroll/route");
const { PATCH } = await import("@/app/api/admissions/[id]/route");

function makeRequest(body: any) {
  return { json: async () => body } as any;
}

describe("Admissions enroll flow", () => {
  let prisma: ReturnType<typeof createMockPrisma>;
  let admissionId: string;
  const sectionId = "sec1";

  beforeEach(async () => {
    prisma = createMockPrisma();
    mockPrisma.current = prisma;
    mockSession.current = { user: { id: "admin1", role: "ADMIN" } };

    admissionId = (
      await prisma.admission.create({
        data: { applicantName: "Zainab Malik", appliedFor: "Grade 9", sessionId: "sess1", stage: "ACTIVE" },
      })
    ).id;
    await prisma.class.create({ data: { id: "class1", name: "Grade 9", sessionId: "sess1" } });
    await prisma.section.create({ data: { id: sectionId, name: "A", classId: "class1" } });
  });

  it("rejects non-admin roles", async () => {
    mockSession.current = { user: { id: "t1", role: "TEACHER" } };
    const res = await POST(
      makeRequest({ email: "z@x.com", rollNumber: "R1", sectionId, password: "supersecure" }),
      { params: Promise.resolve({ id: admissionId }) }
    );
    expect(res.status).toBe(401);
  });

  it("enrolls an applicant and creates a real student + moves stage to WON", async () => {
    const res = await POST(
      makeRequest({ email: "z@x.com", rollNumber: "R1", sectionId, password: "supersecure" }),
      { params: Promise.resolve({ id: admissionId }) }
    );
    expect(res.status).toBe(201);

    const admission = prisma.__store["admission"].find((a: any) => a.id === admissionId);
    expect(admission.stage).toBe("WON");

    const student = prisma.__store["student"].find((s: any) => s.admissionId === admissionId);
    expect(student).toBeTruthy();
    expect(student.name).toBe("Zainab Malik");
    expect(student.rollNumber).toBe("R1");
  });

  it("rejects enrolling the same applicant twice", async () => {
    await POST(makeRequest({ email: "z@x.com", rollNumber: "R1", sectionId, password: "supersecure" }), {
      params: Promise.resolve({ id: admissionId }),
    });
    const res = await POST(
      makeRequest({ email: "z2@x.com", rollNumber: "R2", sectionId, password: "supersecure" }),
      { params: Promise.resolve({ id: admissionId }) }
    );
    expect(res.status).toBe(409);
  });

  it("rejects a duplicate roll number across different admissions", async () => {
    await prisma.student.create({ data: { userId: "u1", name: "Existing", rollNumber: "R1", sectionId } });
    const res = await POST(
      makeRequest({ email: "new@x.com", rollNumber: "R1", sectionId, password: "supersecure" }),
      { params: Promise.resolve({ id: admissionId }) }
    );
    expect(res.status).toBe(409);
  });

  it("blocks directly PATCHing stage to WON (must go through enroll)", async () => {
    const res = await PATCH(makeRequest({ stage: "WON" }), { params: Promise.resolve({ id: admissionId }) });
    expect(res.status).toBe(400);
  });

  it("allows PATCHing stage to PASSIVE", async () => {
    const res = await PATCH(makeRequest({ stage: "PASSIVE" }), { params: Promise.resolve({ id: admissionId }) });
    expect(res.status).toBe(200);
    const admission = prisma.__store["admission"].find((a: any) => a.id === admissionId);
    expect(admission.stage).toBe("PASSIVE");
  });
});
