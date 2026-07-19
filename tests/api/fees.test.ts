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

const { POST } = await import("@/app/api/fees/vouchers/[id]/pay/route");

function makeRequest(body: any) {
  return { json: async () => body } as any;
}

describe("Fee payment API", () => {
  let prisma: ReturnType<typeof createMockPrisma>;
  let voucherId: string;

  beforeEach(async () => {
    prisma = createMockPrisma();
    mockPrisma.current = prisma;
    mockSession.current = { user: { id: "admin1", role: "ADMIN" } };

    voucherId = (
      await prisma.feeVoucher.create({
        data: {
          studentId: "stu1",
          feeStructureId: "fs1",
          sessionId: "sess1",
          amountDue: 15000,
          amountPaid: 0,
          status: "UNPAID",
          dueDate: new Date("2026-08-10"),
        },
      })
    ).id;
  });

  it("records a partial payment and sets status to PARTIALLY_PAID", async () => {
    const res = await POST(makeRequest({ amount: 5000, method: "Cash" }), {
      params: Promise.resolve({ id: voucherId }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.voucher.amountPaid).toBe(5000);
    expect(body.voucher.status).toBe("PARTIALLY_PAID");
  });

  it("marks as PAID once amountPaid reaches amountDue", async () => {
    await POST(makeRequest({ amount: 10000, method: "Cash" }), { params: Promise.resolve({ id: voucherId }) });
    const res = await POST(makeRequest({ amount: 5000, method: "Cash" }), { params: Promise.resolve({ id: voucherId }) });
    const body = await res.json();
    expect(body.voucher.status).toBe("PAID");
    expect(body.voucher.amountPaid).toBe(15000);
  });

  it("rejects a payment that would exceed the amount due", async () => {
    const res = await POST(makeRequest({ amount: 20000, method: "Cash" }), {
      params: Promise.resolve({ id: voucherId }),
    });
    expect(res.status).toBe(400);
    const voucher = prisma.__store["feeVoucher"][0];
    expect(voucher.amountPaid).toBe(0); // unchanged
  });

  it("creates a Payment record for each transaction", async () => {
    await POST(makeRequest({ amount: 5000, method: "Cash" }), { params: Promise.resolve({ id: voucherId }) });
    await POST(makeRequest({ amount: 3000, method: "Card" }), { params: Promise.resolve({ id: voucherId }) });
    const payments = prisma.__store["payment"];
    expect(payments.length).toBe(2);
    expect(payments[0].amount).toBe(5000);
    expect(payments[1].method).toBe("Card");
  });

  it("rejects payment on a cancelled voucher", async () => {
    prisma.__store["feeVoucher"][0].status = "CANCELLED";
    const res = await POST(makeRequest({ amount: 1000, method: "Cash" }), {
      params: Promise.resolve({ id: voucherId }),
    });
    expect(res.status).toBe(400);
  });
});
