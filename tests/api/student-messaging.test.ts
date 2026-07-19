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

const { POST: createThread, GET: getThreads } = await import("@/app/api/chat/threads/route");
const { GET: getTeachers } = await import("@/app/api/student/teachers/route");
const { GET: getMessages, POST: postMessage } = await import(
  "@/app/api/chat/threads/[id]/messages/route"
);

function makeRequest(body: any) {
  return { json: async () => body } as any;
}

describe("Student-to-teacher messaging", () => {
  let prisma: ReturnType<typeof createMockPrisma>;
  let studentUserId: string;
  let ownTeacherId: string, otherTeacherId: string;
  let sectionA: string, sectionB: string;

  beforeEach(async () => {
    prisma = createMockPrisma();
    mockPrisma.current = prisma;

    const classId = (await prisma.class.create({ data: { name: "Grade 9", sessionId: "sess1" } })).id;
    sectionA = (await prisma.section.create({ data: { name: "A", classId } })).id;
    sectionB = (await prisma.section.create({ data: { name: "B", classId } })).id;
    const subjectId = (await prisma.subject.create({ data: { name: "Math" } })).id;

    const studentUser = await prisma.user.create({ data: { email: "s@x.com", passwordHash: "h", role: "STUDENT" } });
    studentUserId = studentUser.id;
    await prisma.student.create({ data: { userId: studentUserId, name: "Kid", rollNumber: "R1", sectionId: sectionA } });

    const ownTeacherUser = await prisma.user.create({ data: { email: "t1@x.com", passwordHash: "h", role: "TEACHER" } });
    ownTeacherId = (await prisma.teacher.create({ data: { userId: ownTeacherUser.id, name: "Own Teacher", employeeCode: "T1" } })).id;
    await prisma.teacherSubjectAssignment.create({ data: { teacherId: ownTeacherId, subjectId, sectionId: sectionA } });

    const otherTeacherUser = await prisma.user.create({ data: { email: "t2@x.com", passwordHash: "h", role: "TEACHER" } });
    otherTeacherId = (await prisma.teacher.create({ data: { userId: otherTeacherUser.id, name: "Other Teacher", employeeCode: "T2" } })).id;
    await prisma.teacherSubjectAssignment.create({ data: { teacherId: otherTeacherId, subjectId, sectionId: sectionB } });

    mockSession.current = { user: { id: studentUserId, role: "STUDENT" } };
  });

  it("a student only sees teachers who teach their own section", async () => {
    const res = await getTeachers();
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.teachers.length).toBe(1);
    expect(body.teachers[0].id).toBe(ownTeacherId);
  });

  it("a student can start a conversation with their own teacher", async () => {
    const res = await createThread(makeRequest({ teacherId: ownTeacherId }));
    expect(res.status).toBe(201);
    const thread = prisma.__store["chatThread"][0];
    expect(thread.type).toBe("TEACHER_STUDENT");
  });

  it("a student CANNOT start a conversation with a teacher who doesn't teach them", async () => {
    const res = await createThread(makeRequest({ teacherId: otherTeacherId }));
    expect(res.status).toBe(403);
  });

  it("a student sees their own thread in the thread list", async () => {
    await createThread(makeRequest({ teacherId: ownTeacherId }));
    const res = await getThreads();
    const body = await res.json();
    expect(body.threads.length).toBe(1);
  });

  it("a student can send and read messages in their own thread", async () => {
    const createRes = await createThread(makeRequest({ teacherId: ownTeacherId }));
    const { thread } = await createRes.json();

    const sendRes = await postMessage(makeRequest({ content: "Hi teacher!" }), {
      params: Promise.resolve({ id: thread.id }),
    });
    expect(sendRes.status).toBe(201);

    const getRes = await getMessages(makeRequest(null), { params: Promise.resolve({ id: thread.id }) });
    const body = await getRes.json();
    expect(body.messages.length).toBe(1);
    expect(body.messages[0].content).toBe("Hi teacher!");
  });

  it("a DIFFERENT student cannot read messages in a thread they're not part of", async () => {
    const createRes = await createThread(makeRequest({ teacherId: ownTeacherId }));
    const { thread } = await createRes.json();

    const otherStudentUser = await prisma.user.create({ data: { email: "s2@x.com", passwordHash: "h", role: "STUDENT" } });
    await prisma.student.create({ data: { userId: otherStudentUser.id, name: "Other Kid", rollNumber: "R2", sectionId: sectionA } });
    mockSession.current = { user: { id: otherStudentUser.id, role: "STUDENT" } };

    const res = await getMessages(makeRequest(null), { params: Promise.resolve({ id: thread.id }) });
    expect(res.status).toBe(403);
  });
});
