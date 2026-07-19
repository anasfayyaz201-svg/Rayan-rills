"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  LayoutDashboard,
  UserPlus,
  Users,
  UserX,
  CalendarCheck,
  BookOpen,
  ClipboardList,
  Clock,
  PenSquare,
  FileText,
  Wallet,
  MessageSquare,
  GraduationCap,
  LogOut,
  Phone,
  Settings,
} from "lucide-react";

const ADMIN_NAV = [
  { href: "/dashboard/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard/admin/classes", label: "Classes & Sections", icon: BookOpen },
  { href: "/dashboard/admin/subjects", label: "Subjects", icon: BookOpen },
  { href: "/dashboard/admin/admissions", label: "Admissions", icon: UserPlus },
  { href: "/dashboard/admin/inquiries", label: "Inquiries", icon: Phone },
  { href: "/dashboard/admin/students", label: "Students", icon: Users },
  { href: "/dashboard/admin/parents", label: "Parents", icon: Users },
  { href: "/dashboard/admin/teachers", label: "Teachers", icon: GraduationCap },
  { href: "/dashboard/admin/withdrawals", label: "Withdrawal Process", icon: UserX },
  { href: "/dashboard/admin/attendance", label: "Attendance Mgmt.", icon: CalendarCheck },
  { href: "/dashboard/admin/syllabus", label: "Syllabus Mgmt.", icon: BookOpen },
  { href: "/dashboard/admin/homework", label: "Homework", icon: ClipboardList },
  { href: "/dashboard/admin/timetable", label: "Timetable & Staffing", icon: Clock },
  { href: "/dashboard/admin/exams", label: "Examination", icon: PenSquare },
  { href: "/dashboard/admin/datesheets", label: "Test System", icon: FileText },
  { href: "/dashboard/admin/fees", label: "Fee Voucher", icon: Wallet },
  { href: "/dashboard/admin/messages", label: "Internal & External Commn", icon: MessageSquare },
  { href: "/dashboard/admin/settings", label: "School Settings", icon: Settings },
];

// Super Admin gets everything Admin gets, plus the ability to manage other
// Admin accounts — a plain Admin should never see or reach this link.
const SUPER_ADMIN_NAV = [
  ...ADMIN_NAV,
  { href: "/dashboard/admin/admins", label: "Admins", icon: Users },
];

const TEACHER_NAV = [
  { href: "/dashboard/teacher", label: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard/teacher/attendance", label: "Mark Attendance", icon: CalendarCheck },
  { href: "/dashboard/teacher/homework", label: "Homework", icon: ClipboardList },
  { href: "/dashboard/teacher/syllabus", label: "Syllabus", icon: BookOpen },
  { href: "/dashboard/teacher/exams", label: "Quizzes & Exams", icon: PenSquare },
  { href: "/dashboard/teacher/timetable", label: "My Timetable", icon: Clock },
  { href: "/dashboard/teacher/messages", label: "Messages", icon: MessageSquare },
];

const STUDENT_NAV = [
  { href: "/dashboard/student", label: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard/student/timetable", label: "Timetable", icon: Clock },
  { href: "/dashboard/student/homework", label: "Homework", icon: ClipboardList },
  { href: "/dashboard/student/exams", label: "Quizzes & Exams", icon: PenSquare },
  { href: "/dashboard/student/attendance", label: "Attendance", icon: CalendarCheck },
  { href: "/dashboard/student/fees", label: "Fee Vouchers", icon: Wallet },
  { href: "/dashboard/student/messages", label: "Messages", icon: MessageSquare },
];

const PARENT_NAV = [
  { href: "/dashboard/parent", label: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard/parent/attendance", label: "Attendance", icon: CalendarCheck },
  { href: "/dashboard/parent/exams", label: "Results & Datesheets", icon: PenSquare },
  { href: "/dashboard/parent/fees", label: "Fee Vouchers", icon: Wallet },
  { href: "/dashboard/parent/messages", label: "Messages", icon: MessageSquare },
];

const NAV_BY_ROLE: Record<string, typeof ADMIN_NAV> = {
  SUPER_ADMIN: SUPER_ADMIN_NAV,
  ADMIN: ADMIN_NAV,
  TEACHER: TEACHER_NAV,
  STUDENT: STUDENT_NAV,
  PARENT: PARENT_NAV,
};

export function Sidebar({ role }: { role: string }) {
  const pathname = usePathname();
  const nav = NAV_BY_ROLE[role] ?? STUDENT_NAV;

  return (
    <aside className="hidden md:flex w-64 shrink-0 flex-col bg-gradient-to-b from-[#F2EFE6] to-[#EAE6D9] border-r border-rule h-screen sticky top-0 overflow-y-auto">
      <div className="px-5 py-5 border-b border-rule">
        <p className="font-mono text-[11px] tracking-widest text-ink/45 uppercase">
          Current Session
        </p>
        <p className="font-display text-xl text-ink mt-0.5">2026–27</p>
      </div>

      <nav className="flex-1 py-3 px-2.5 space-y-0.5">
        {nav.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-3 px-3.5 py-2.5 text-sm rounded-md transition-all ${
                active
                  ? "gradient-ink text-paper shadow-md ring-1 ring-inset ring-brass/20"
                  : "text-ink/65 hover:bg-ink/[0.06] hover:text-ink"
              }`}
            >
              <Icon size={17} strokeWidth={1.75} className={active ? "text-brass" : ""} />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>

      <button
        onClick={() => signOut({ callbackUrl: "/login" })}
        className="flex items-center gap-3 px-5 py-3 text-sm border-t border-rule text-ink/60 hover:bg-ink/5 hover:text-red-700 transition-colors"
      >
        <LogOut size={17} strokeWidth={1.75} />
        <span>Log out</span>
      </button>
    </aside>
  );
}
