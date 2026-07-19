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

const { POST: enroll } = await import("@/app/api/admissions/[id]/enroll/route");
const { POST: createStudent } = await import("@/app/api/students/route");
const { POST: createInquiry, GET: getInquiries } = await import("@/app/api/inquiries/route");
const { PATCH: patchInquiry } = await import("@/app/api/inquiries/[id]/route");
const { POST: changeStudentStatus } = await import("@/app/api/students/[id]/status/route");

function makeRequest(body: any) {
  return { json: async () => body } as any;
}

describe("Auto fee generation on enrollment", () => {
  let prisma: ReturnType<typeof createMockPrisma>;
  let admissionId: string;
  let sectionId: string;

  beforeEach(async () => {
    prisma = createMockPrisma();
    mockPrisma.current = prisma;
    mockSession.current = { user: { id: "admin1", role: "ADMIN" } };

    await prisma.session.create({ data: { id: "sess1", label: "2026-27", startDate: new Date(), endDate: new Date(), isCurrent: true } });
    await prisma.class.create({ data: { id: "class1", name: "Grade 9", sessionId: "sess1" } });
    sectionId = (await prisma.section.create({ data: { name: "A", classId: "class1" } })).id;

    await prisma.feeStructure.create({ data: { className: "Grade 9", amount: 15000, frequency: "Monthly", category: "Tuition" } });

    admissionId = (
      await prisma.admission.create({
        data: { applicantName: "Zainab Malik", appliedFor: "Grade 9", sessionId: "sess1", stage: "ACTIVE" },
      })
    ).id;
  });

  it("automatically generates a fee voucher matching the student's class when enrolled", async () => {
    const res = await enroll(
      makeRequest({ email: "z@x.com", rollNumber: "R1", sectionId, password: "supersecure" }),
      { params: Promise.resolve({ id: admissionId }) }
    );
    expect(res.status).toBe(201);
    const vouchers = prisma.__store["feeVoucher"];
    expect(vouchers.length).toBe(1);
    expect(vouchers[0].amountDue).toBe(15000);
    expect(vouchers[0].status).toBe("UNPAID");
  });

  it("does not fail enrollment if no fee structure exists for that class", async () => {
    await prisma.class.create({ data: { id: "class2", name: "Grade 10", sessionId: "sess1" } });
    const otherSectionId = (await prisma.section.create({ data: { name: "A", classId: "class2" } })).id;
    const otherAdmissionId = (
      await prisma.admission.create({ data: { applicantName: "Other Kid", appliedFor: "Grade 10", sessionId: "sess1", stage: "ACTIVE" } })
    ).id;

    const res = await enroll(
      makeRequest({ email: "o@x.com", rollNumber: "R2", sectionId: otherSectionId, password: "supersecure" }),
      { params: Promise.resolve({ id: otherAdmissionId }) }
    );
    expect(res.status).toBe(201);
    expect(prisma.__store["feeVoucher"].length).toBe(0);
  });
});

describe("Sibling / parent linking at student creation time", () => {
  let prisma: ReturnType<typeof createMockPrisma>;
  let sectionId: string;
  let parentId: string;

  beforeEach(async () => {
    prisma = createMockPrisma();
    mockPrisma.current = prisma;
    mockSession.current = { user: { id: "admin1", role: "ADMIN" } };

    const classId = (await prisma.class.create({ data: { name: "Grade 9", sessionId: "sess1" } })).id;
    sectionId = (await prisma.section.create({ data: { name: "A", classId } })).id;

    const parentUser = await prisma.user.create({ data: { email: "p@x.com", passwordHash: "h", role: "PARENT" } });
    parentId = (await prisma.parent.create({ data: { userId: parentUser.id, name: "Existing Parent" } })).id;
  });

  it("links a new student to an existing parent as a sibling when parentId is provided", async () => {
    const res = await createStudent(
      makeRequest({ name: "New Kid", email: "nk@x.com", rollNumber: "R1", sectionId, password: "supersecure", parentId, relation: "Mother" })
    );
    expect(res.status).toBe(201);
    const links = prisma.__store["parentStudentLink"];
    expect(links.length).toBe(1);
    expect(links[0].parentId).toBe(parentId);
    expect(links[0].relation).toBe("Mother");
  });

  it("creates a student with no parent link when parentId is omitted", async () => {
    const res = await createStudent(
      makeRequest({ name: "New Kid", email: "nk2@x.com", rollNumber: "R2", sectionId, password: "supersecure" })
    );
    expect(res.status).toBe(201);
    expect(prisma.__store["parentStudentLink"].length).toBe(0);
  });

  it("rejects linking to a parent that doesn't exist", async () => {
    const res = await createStudent(
      makeRequest({ name: "New Kid", email: "nk3@x.com", rollNumber: "R3", sectionId, password: "supersecure", parentId: "fake-id" })
    );
    expect(res.status).toBe(400);
  });
});

describe("Status change for Students", () => {
  let prisma: ReturnType<typeof createMockPrisma>;
  let studentId: string, studentUserId: string;

  beforeEach(async () => {
    prisma = createMockPrisma();
    mockPrisma.current = prisma;
    const studentUser = await prisma.user.create({ data: { email: "s@x.com", passwordHash: "h", role: "STUDENT" } });
    studentUserId = studentUser.id;
    studentId = (await prisma.student.create({ data: { userId: studentUserId, name: "Kid", rollNumber: "R1", sectionId: "sec1" } })).id;
    mockSession.current = { user: { id: "admin1", role: "ADMIN" } };
  });

  it("admin can change a student's status to SUSPENDED", async () => {
    const res = await changeStudentStatus(makeRequest({ status: "SUSPENDED" }), { params: Promise.resolve({ id: studentId }) });
    expect(res.status).toBe(200);
    const student = prisma.__store["student"].find((s: any) => s.id === studentId);
    const user = prisma.__store["user"].find((u: any) => u.id === studentUserId);
    expect(student.status).toBe("SUSPENDED");
    expect(user.status).toBe("SUSPENDED");
  });

  it("a teacher cannot change a student's status", async () => {
    mockSession.current = { user: { id: "t1", role: "TEACHER" } };
    const res = await changeStudentStatus(makeRequest({ status: "SUSPENDED" }), { params: Promise.resolve({ id: studentId }) });
    expect(res.status).toBe(401);
  });
});

describe("Walk-in inquiry logging", () => {
  let prisma: ReturnType<typeof createMockPrisma>;

  beforeEach(async () => {
    prisma = createMockPrisma();
    mockPrisma.current = prisma;
    mockSession.current = { user: { id: "admin1", role: "ADMIN" } };
  });

  it("admin can log a walk-in visitor", async () => {
    const res = await createInquiry(
      makeRequest({ visitorName: "Mr. Khan", phone: "0300-1234567", studentName: "Ahmed Khan", studentAge: 10, interestedIn: "Grade 5" })
    );
    expect(res.status).toBe(201);
    expect(prisma.__store["inquiry"].length).toBe(1);
  });

  it("a new inquiry defaults to NEW status", async () => {
    const res = await createInquiry(makeRequest({ visitorName: "Mrs. Ali", phone: "0300-7654321" }));
    const { inquiry } = await res.json();
    expect(inquiry.status).toBe("NEW");
  });

  it("status can be updated (e.g. to CONVERTED once they enroll)", async () => {
    const createRes = await createInquiry(makeRequest({ visitorName: "Mrs. Ali", phone: "0300-7654321" }));
    const { inquiry } = await createRes.json();

    const res = await patchInquiry(makeRequest({ status: "CONVERTED" }), { params: Promise.resolve({ id: inquiry.id }) });
    expect(res.status).toBe(200);
    const updated = prisma.__store["inquiry"].find((i: any) => i.id === inquiry.id);
    expect(updated.status).toBe("CONVERTED");
  });

  it("a teacher cannot view or log inquiries", async () => {
    mockSession.current = { user: { id: "t1", role: "TEACHER" } };
    const getRes = await getInquiries();
    expect(getRes.status).toBe(401);
    const postRes = await createInquiry(makeRequest({ visitorName: "Sneaky", phone: "0300-0000000" }));
    expect(postRes.status).toBe(401);
  });
});
