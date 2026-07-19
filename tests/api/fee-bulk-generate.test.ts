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

const { POST: bulkGenerate } = await import("@/app/api/fees/bulk-generate/route");

function makeRequest(body: any) {
  return { json: async () => body } as any;
}

describe("Bulk monthly fee generation", () => {
  let prisma: ReturnType<typeof createMockPrisma>;
  let grade9Section: string, grade10Section: string;

  beforeEach(async () => {
    prisma = createMockPrisma();
    mockPrisma.current = prisma;
    mockSession.current = { user: { id: "admin1", role: "ADMIN" } };

    await prisma.session.create({ data: { id: "sess1", label: "2026-27", startDate: new Date(), endDate: new Date(), isCurrent: true } });

    const grade9 = await prisma.class.create({ data: { name: "Grade 9", sessionId: "sess1" } });
    grade9Section = (await prisma.section.create({ data: { name: "A", classId: grade9.id } })).id;

    const grade10 = await prisma.class.create({ data: { name: "Grade 10", sessionId: "sess1" } });
    grade10Section = (await prisma.section.create({ data: { name: "A", classId: grade10.id } })).id;

    // Different fee amounts for different classes — the core requirement
    await prisma.feeStructure.create({ data: { className: "Grade 9", amount: 15000, frequency: "Monthly", category: "Tuition" } });
    await prisma.feeStructure.create({ data: { className: "Grade 10", amount: 20000, frequency: "Monthly", category: "Tuition" } });

    // 2 students in Grade 9, 1 in Grade 10
    for (let i = 0; i < 2; i++) {
      const u = await prisma.user.create({ data: { email: `g9-${i}@x.com`, passwordHash: "h", role: "STUDENT" } });
      await prisma.student.create({ data: { userId: u.id, name: `G9 Student ${i}`, rollNumber: `G9-${i}`, sectionId: grade9Section, status: "ACTIVE" } });
    }
    const u10 = await prisma.user.create({ data: { email: "g10@x.com", passwordHash: "h", role: "STUDENT" } });
    await prisma.student.create({ data: { userId: u10.id, name: "G10 Student", rollNumber: "G10-0", sectionId: grade10Section, status: "ACTIVE" } });
  });

  it("generates a voucher for every active student, using each class's own fee amount", async () => {
    const res = await bulkGenerate(makeRequest({ dueDate: "2026-08-10" }));
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.generated).toBe(3);
    expect(body.studentsProcessed).toBe(3);

    const vouchers = prisma.__store["feeVoucher"];
    const g9Vouchers = vouchers.filter((v: any) => v.amountDue === 15000);
    const g10Vouchers = vouchers.filter((v: any) => v.amountDue === 20000);
    expect(g9Vouchers.length).toBe(2);
    expect(g10Vouchers.length).toBe(1);
  });

  it("running it twice for the same month does not create duplicate vouchers", async () => {
    await bulkGenerate(makeRequest({ dueDate: "2026-08-10" }));
    const res = await bulkGenerate(makeRequest({ dueDate: "2026-08-15" })); // same month, different day
    const body = await res.json();
    expect(body.generated).toBe(0);
    expect(body.skipped).toBe(3);
    expect(prisma.__store["feeVoucher"].length).toBe(3);
  });

  it("running it for a NEW month creates fresh vouchers alongside the old ones", async () => {
    await bulkGenerate(makeRequest({ dueDate: "2026-08-10" }));
    const res = await bulkGenerate(makeRequest({ dueDate: "2026-09-10" }));
    const body = await res.json();
    expect(body.generated).toBe(3);
    expect(prisma.__store["feeVoucher"].length).toBe(6);
  });

  it("archived (withdrawn) students are not billed", async () => {
    const withdrawnUser = await prisma.user.create({ data: { email: "withdrawn@x.com", passwordHash: "h", role: "STUDENT" } });
    await prisma.student.create({
      data: { userId: withdrawnUser.id, name: "Withdrawn Kid", rollNumber: "W-1", sectionId: grade9Section, status: "ARCHIVED" },
    });

    const res = await bulkGenerate(makeRequest({ dueDate: "2026-08-10" }));
    const body = await res.json();
    expect(body.studentsProcessed).toBe(3); // still only the 3 active ones
  });

  it("a non-admin cannot trigger bulk generation", async () => {
    mockSession.current = { user: { id: "t1", role: "TEACHER" } };
    const res = await bulkGenerate(makeRequest({ dueDate: "2026-08-10" }));
    expect(res.status).toBe(401);
  });
});
