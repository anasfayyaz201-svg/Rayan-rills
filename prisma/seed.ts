import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding database...");

  // --- Session ---
  const session = await prisma.session.upsert({
    where: { label: "2026-27" },
    update: {},
    create: {
      label: "2026-27",
      startDate: new Date("2026-08-01"),
      endDate: new Date("2027-06-30"),
      isCurrent: true,
    },
  });

  // --- Classes & Sections ---
  const grade9 = await prisma.class.upsert({
    where: { name_sessionId: { name: "Grade 9", sessionId: session.id } },
    update: {},
    create: { name: "Grade 9", sessionId: session.id },
  });
  const sectionA = await prisma.section.upsert({
    where: { name_classId: { name: "A", classId: grade9.id } },
    update: {},
    create: { name: "A", classId: grade9.id },
  });

  // --- Subjects ---
  const subjectNames = ["Mathematics", "English", "Physics", "Chemistry", "Biology"];
  const subjects = [];
  for (const name of subjectNames) {
    const s = await prisma.subject.upsert({ where: { name }, update: {}, create: { name } });
    subjects.push(s);
  }

  const passwordHash = await bcrypt.hash("Password123!", 12);

  // --- Super Admin ---
  const superAdminUser = await prisma.user.upsert({
    where: { email: "superadmin@ledger.school" },
    update: {},
    create: {
      email: "superadmin@ledger.school",
      passwordHash,
      role: "SUPER_ADMIN",
      superAdmin: { create: { name: "Aisha Khan" } },
    },
  });

  // --- Admin (created under the Super Admin) ---
  await prisma.user.upsert({
    where: { email: "admin@ledger.school" },
    update: {},
    create: {
      email: "admin@ledger.school",
      passwordHash,
      role: "ADMIN",
      admin: { create: { name: "Zainab Farooq", createdBy: superAdminUser.id } },
    },
  });

  // --- Teacher ---
  const teacherUser = await prisma.user.upsert({
    where: { email: "teacher@ledger.school" },
    update: {},
    create: {
      email: "teacher@ledger.school",
      passwordHash,
      role: "TEACHER",
      teacher: {
        create: {
          name: "Mr. Bilal Ahmed",
          employeeCode: "T-001",
          qualification: "M.Sc Mathematics",
          phone: "0321-9876543",
          joiningDate: new Date("2022-08-01"),
        },
      },
    },
    include: { teacher: true },
  });

  // Assign this teacher to every seeded subject for Section A — so testing
  // quizzes/exams/homework/syllabus/grading against any subject just works,
  // rather than only the first one.
  for (const subject of subjects) {
    await prisma.teacherSubjectAssignment.upsert({
      where: {
        teacherId_subjectId_sectionId: {
          teacherId: teacherUser.teacher!.id,
          subjectId: subject.id,
          sectionId: sectionA.id,
        },
      },
      update: {},
      create: {
        teacherId: teacherUser.teacher!.id,
        subjectId: subject.id,
        sectionId: sectionA.id,
      },
    });
  }

  // --- Students (two siblings + one standalone) ---
  const student1User = await prisma.user.upsert({
    where: { email: "ali.raza@ledger.school" },
    update: {},
    create: {
      email: "ali.raza@ledger.school",
      passwordHash,
      role: "STUDENT",
      student: {
        create: { name: "Ali Raza", rollNumber: "9A-001", gender: "MALE", sectionId: sectionA.id },
      },
    },
    include: { student: true },
  });

  const student2User = await prisma.user.upsert({
    where: { email: "sana.raza@ledger.school" },
    update: {},
    create: {
      email: "sana.raza@ledger.school",
      passwordHash,
      role: "STUDENT",
      student: {
        create: { name: "Sana Raza", rollNumber: "9A-002", gender: "FEMALE", sectionId: sectionA.id },
      },
    },
    include: { student: true },
  });

  await prisma.user.upsert({
    where: { email: "hamza.tariq@ledger.school" },
    update: {},
    create: {
      email: "hamza.tariq@ledger.school",
      passwordHash,
      role: "STUDENT",
      student: {
        create: { name: "Hamza Tariq", rollNumber: "9A-003", gender: "MALE", sectionId: sectionA.id },
      },
    },
  });

  // --- Parent linked to both siblings ---
  const parentUser = await prisma.user.upsert({
    where: { email: "parent@ledger.school" },
    update: {},
    create: {
      email: "parent@ledger.school",
      passwordHash,
      role: "PARENT",
      parent: { create: { name: "Tariq Raza", phone: "0333-4567890" } },
    },
    include: { parent: true },
  });

  await prisma.parentStudentLink.upsert({
    where: { parentId_studentId: { parentId: parentUser.parent!.id, studentId: student1User.student!.id } },
    update: {},
    create: { parentId: parentUser.parent!.id, studentId: student1User.student!.id, relation: "Father" },
  });
  await prisma.parentStudentLink.upsert({
    where: { parentId_studentId: { parentId: parentUser.parent!.id, studentId: student2User.student!.id } },
    update: {},
    create: { parentId: parentUser.parent!.id, studentId: student2User.student!.id, relation: "Father" },
  });

  // --- Timetable ---
  await prisma.timetableEntry.createMany({
    data: [
      { sectionId: sectionA.id, subjectId: subjects[0].id, dayOfWeek: 1, startTime: "08:00", endTime: "08:45", room: "101" },
      { sectionId: sectionA.id, subjectId: subjects[1].id, dayOfWeek: 1, startTime: "08:45", endTime: "09:30", room: "101" },
      { sectionId: sectionA.id, subjectId: subjects[2].id, dayOfWeek: 2, startTime: "08:00", endTime: "08:45", room: "Lab 1" },
    ],
    skipDuplicates: true,
  });

  // --- Fee structure + voucher ---
  let feeStructure = await prisma.feeStructure.findFirst({
    where: { className: "Grade 9", category: "Tuition" },
  });
  if (!feeStructure) {
    feeStructure = await prisma.feeStructure.create({
      data: { className: "Grade 9", amount: 15000, frequency: "Monthly", category: "Tuition" },
    });
  }

  const existingVoucher = await prisma.feeVoucher.findFirst({
    where: { studentId: student1User.student!.id, feeStructureId: feeStructure.id },
  });
  if (!existingVoucher) {
    await prisma.feeVoucher.create({
      data: {
        studentId: student1User.student!.id,
        feeStructureId: feeStructure.id,
        sessionId: session.id,
        amountDue: 15000,
        dueDate: new Date("2026-08-10"),
        status: "UNPAID",
      },
    });
  }

  // --- Admission enquiry sample ---
  const existingAdmission = await prisma.admission.findFirst({
    where: { applicantName: "Zainab Malik", appliedFor: "Grade 9" },
  });
  if (!existingAdmission) {
    await prisma.admission.create({
      data: {
        applicantName: "Zainab Malik",
        appliedFor: "Grade 9",
        sessionId: session.id,
        stage: "ENQUIRY",
        source: "Online",
        guardianName: "Malik family",
      },
    });
  }

  // --- Walk-in inquiry sample ---
  const existingInquiry = await prisma.inquiry.findFirst({
    where: { visitorName: "Mr. Farooq", studentName: "Bilal Farooq" },
  });
  if (!existingInquiry) {
    await prisma.inquiry.create({
      data: {
        visitorName: "Mr. Farooq",
        phone: "0300-1234567",
        studentName: "Bilal Farooq",
        studentAge: 11,
        interestedIn: "Grade 6",
        notes: "Asked about transport fee and school timings.",
      },
    });
  }

  console.log("Seed complete.");
  console.log("Login credentials (all use password: Password123!):");
  console.log("  Super Admin: superadmin@ledger.school");
  console.log("  Admin:       admin@ledger.school");
  console.log("  Teacher:     teacher@ledger.school");
  console.log("  Student:     ali.raza@ledger.school");
  console.log("  Parent:      parent@ledger.school");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
