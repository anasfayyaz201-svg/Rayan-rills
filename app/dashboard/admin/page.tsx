import { prisma } from "@/lib/prisma";
import { StatCard } from "@/components/dashboard/StatCard";
import { GenderDonut } from "@/components/dashboard/GenderDonut";
import { AdmissionFunnel } from "@/components/dashboard/AdmissionFunnel";
import { RecentActivity } from "@/components/dashboard/RecentActivity";
import {
  ClipboardList,
  UserPlus,
  Users,
  GraduationCap,
  Wallet,
} from "lucide-react";

export default async function AdminDashboardPage() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const [
    admissionsTotal,
    admissionsSelf,
    admissionsToday,
    studentsTotal,
    studentsBoys,
    studentsGirls,
    teachersTotal,
    staffAttendanceToday,
    studentAttendanceToday,
    admissionEnquiryActive,
    admissionEnquiryWon,
    admissionEnquiryPassive,
    feeVouchers,
    currentSession,
  ] = await Promise.all([
    prisma.admission.count(),
    prisma.admission.count({ where: { source: "Self" } }),
    prisma.admission.count({ where: { createdAt: { gte: today, lt: tomorrow } } }),
    prisma.student.count(),
    prisma.student.count({ where: { gender: "MALE" } }),
    prisma.student.count({ where: { gender: "FEMALE" } }),
    prisma.teacher.count(),
    prisma.staffAttendance.findMany({
      where: { date: { gte: today, lt: tomorrow } },
      select: { status: true },
    }),
    prisma.attendance.findMany({
      where: { date: { gte: today, lt: tomorrow } },
      select: { status: true },
    }),
    prisma.admission.count({ where: { stage: "ACTIVE" } }),
    prisma.admission.count({ where: { stage: "WON" } }),
    prisma.admission.count({ where: { stage: "PASSIVE" } }),
    prisma.feeVoucher.findMany({ select: { amountDue: true, amountPaid: true } }),
    prisma.session.findFirst({ where: { isCurrent: true } }),
  ]);

  const staffPresent = staffAttendanceToday.filter((a) => a.status === "PRESENT").length;
  const staffAbsent = staffAttendanceToday.filter((a) => a.status === "ABSENT").length;
  const staffLeave = staffAttendanceToday.filter((a) => a.status === "LEAVE").length;

  const studentPresent = studentAttendanceToday.filter((a) => a.status === "PRESENT").length;
  const studentAbsent = studentAttendanceToday.filter((a) => a.status === "ABSENT").length;
  const studentLeave = studentAttendanceToday.filter((a) => a.status === "LEAVE").length;

  const totalDue = feeVouchers.reduce((sum, v) => sum + v.amountDue, 0);
  const totalCollected = feeVouchers.reduce((sum, v) => sum + v.amountPaid, 0);
  const collectionRate = totalDue > 0 ? Math.round((totalCollected / totalDue) * 100) : 0;

  const todayLabel = today.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

  return (
    <div className="space-y-6">
      <div className="gradient-ink rounded-lg p-6 shadow-lg relative overflow-hidden ring-1 ring-inset ring-white/5">
        <div className="absolute -right-8 -top-8 h-48 w-48 glow-brass" />
        <div className="absolute -right-16 top-16 h-40 w-40 glow-sage" />
        <div className="relative">
          <p className="font-mono text-xs uppercase tracking-widest text-brass mb-1.5">
            {todayLabel} · Session {currentSession?.label ?? "—"}
          </p>
          <h1 className="font-display text-3xl text-paper">Good to see you.</h1>
          <p className="text-paper/50 text-sm mt-1.5">
            {studentsTotal} students · {teachersTotal} teaching staff · {admissionEnquiryActive} active enquiries
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          icon={ClipboardList}
          label="Registration"
          value={admissionsTotal}
          accent="ink"
          sub={[
            { label: "Self", value: admissionsSelf },
            { label: "Online", value: admissionsTotal - admissionsSelf },
          ]}
        />
        <StatCard
          icon={UserPlus}
          label="Admissions"
          value={studentsTotal}
          accent="sage"
          sub={[
            { label: "Today", value: admissionsToday },
            { label: "Active", value: admissionEnquiryActive },
          ]}
        />
        <StatCard
          icon={Users}
          label="Students"
          value={studentsTotal}
          accent="brass"
          sub={[
            { label: "P", value: studentPresent },
            { label: "A", value: studentAbsent },
            { label: "L", value: studentLeave },
          ]}
        />
        <StatCard
          icon={GraduationCap}
          label="Teaching Staff"
          value={teachersTotal}
          accent="ink"
          sub={[
            { label: "P", value: staffPresent },
            { label: "A", value: staffAbsent },
            { label: "L", value: staffLeave },
          ]}
        />
        <StatCard
          icon={Wallet}
          label="Fee Collection"
          value={collectionRate}
          accent="sage"
          sub={[
            { label: "Collected", value: totalCollected },
            { label: "Due", value: totalDue },
          ]}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="surface-card p-6">
          <p className="font-mono text-xs uppercase tracking-widest text-ink/50 mb-4">
            Students by gender
          </p>
          <GenderDonut boys={studentsBoys} girls={studentsGirls} />
        </div>

        <div className="surface-card p-6">
          <p className="font-mono text-xs uppercase tracking-widest text-ink/50 mb-4">
            Admission enquiry — {currentSession?.label ?? "current session"}
          </p>
          <AdmissionFunnel
            active={admissionEnquiryActive}
            won={admissionEnquiryWon}
            passive={admissionEnquiryPassive}
          />
        </div>

        <RecentActivity />
      </div>
    </div>
  );
}
