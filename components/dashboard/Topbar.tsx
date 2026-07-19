"use client";

import Link from "next/link";
import { Bell, MessageCircle, Calendar, CheckSquare } from "lucide-react";
import { useState } from "react";

const MESSAGES_HREF: Record<string, string> = {
  SUPER_ADMIN: "/dashboard/admin/messages",
  ADMIN: "/dashboard/admin/messages",
  TEACHER: "/dashboard/teacher/messages",
  STUDENT: "/dashboard/student/messages",
  PARENT: "/dashboard/parent/messages",
};

const CALENDAR_HREF: Record<string, string> = {
  SUPER_ADMIN: "/dashboard/admin/timetable",
  ADMIN: "/dashboard/admin/timetable",
  TEACHER: "/dashboard/teacher/timetable",
  STUDENT: "/dashboard/student/timetable",
  // Parents don't have a timetable page — Attendance is the closest
  // schedule-related view, so point there instead of a dead link.
  PARENT: "/dashboard/parent/attendance",
};

// "Tasks" points at whichever page actually holds this role's pending work.
const TASKS_HREF: Record<string, string> = {
  SUPER_ADMIN: "/dashboard/admin/admissions",
  ADMIN: "/dashboard/admin/admissions",
  TEACHER: "/dashboard/teacher/exams",
  STUDENT: "/dashboard/student/homework",
  PARENT: "/dashboard/parent/fees",
};

export function Topbar({ role, name }: { role: string; name: string }) {
  const [notifOpen, setNotifOpen] = useState(false);

  const roleLabel = role
    .toLowerCase()
    .split("_")
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ");

  return (
    <header className="sticky top-0 z-10 bg-ink border-b border-rule">
      <div className="flex items-center justify-between px-6 py-3.5">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-full gradient-brass flex items-center justify-center shadow-sm ring-1 ring-inset ring-white/30">
            <span className="font-display text-ink text-sm font-medium">
              {name.charAt(0)}
            </span>
          </div>
          <div>
            <p className="text-paper text-sm leading-none">{name}</p>
            <p className="text-paper/50 text-xs mt-0.5">{roleLabel}</p>
          </div>
        </div>

        <span className="font-display text-xl text-brass tracking-tight">
          Ledger
        </span>

        <div className="flex items-center gap-5 text-paper/70">
          <Link href={MESSAGES_HREF[role] ?? "/dashboard"} aria-label="Messages" className="hover:text-paper transition-colors">
            <MessageCircle size={18} strokeWidth={1.75} />
          </Link>
          {CALENDAR_HREF[role] && (
            <Link href={CALENDAR_HREF[role]} aria-label="Timetable" className="hover:text-paper transition-colors">
              <Calendar size={18} strokeWidth={1.75} />
            </Link>
          )}
          <Link href={TASKS_HREF[role] ?? "/dashboard"} aria-label="Pending tasks" className="hover:text-paper transition-colors">
            <CheckSquare size={18} strokeWidth={1.75} />
          </Link>
          <div className="relative">
            <button
              aria-label="Notifications"
              onClick={() => setNotifOpen((o) => !o)}
              className="relative hover:text-paper transition-colors"
            >
              <Bell size={18} strokeWidth={1.75} />
              <span className="absolute -top-1.5 -right-1.5 h-3.5 w-3.5 rounded-full bg-brass text-[9px] leading-[14px] text-ink text-center font-mono">
                •
              </span>
            </button>
            {notifOpen && (
              <div className="absolute right-0 mt-3 w-72 surface-card shadow-lg text-ink">
                <div className="px-4 py-3 border-b border-rule font-mono text-xs uppercase tracking-widest text-ink/50">
                  Notifications
                </div>
                <div className="px-4 py-6 text-sm text-ink/50 text-center">
                  Nothing new right now.
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
