"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarCheck, ClipboardList, Wallet, ArrowRight, Clock, PenSquare } from "lucide-react";
import { StatCard } from "@/components/dashboard/StatCard";

type Summary = {
  name: string;
  rollNumber: string;
  className: string;
  attendancePct: number | null;
  pendingWork: number;
  unpaidVouchers: number;
};

export default function StudentDashboardPage() {
  const [summary, setSummary] = useState<Summary | null>(null);

  useEffect(() => {
    fetch("/api/student/summary").then((r) => r.json()).then(setSummary);
  }, []);

  return (
    <div className="space-y-6">
      <div className="gradient-ink rounded-lg p-6 shadow-lg relative overflow-hidden ring-1 ring-inset ring-white/5">
        <div className="absolute -right-8 -top-8 h-48 w-48 glow-brass" />
        <div className="absolute -right-16 top-16 h-40 w-40 glow-sage" />
        <div className="relative">
          <p className="font-mono text-xs uppercase tracking-widest text-brass mb-1.5">
            {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
          </p>
          <h1 className="font-display text-3xl text-paper">
            {summary ? `Welcome, ${summary.name.split(" ")[0]}` : "Dashboard"}
          </h1>
          <p className="text-paper/50 text-sm mt-1.5">
            {summary ? `${summary.className} · Roll #${summary.rollNumber}` : "Loading…"}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          icon={CalendarCheck}
          label="Attendance"
          value={summary?.attendancePct ?? 0}
          accent="sage"
          sub={[{ label: "Present rate", value: summary?.attendancePct ?? 0 }]}
        />
        <StatCard
          icon={ClipboardList}
          label="Pending work"
          value={summary?.pendingWork ?? 0}
          accent="brass"
          sub={[{ label: "Ungraded", value: summary?.pendingWork ?? 0 }]}
        />
        <StatCard
          icon={Wallet}
          label="Unpaid vouchers"
          value={summary?.unpaidVouchers ?? 0}
          accent="ink"
          sub={[{ label: "Outstanding", value: summary?.unpaidVouchers ?? 0 }]}
        />
      </div>

      <div className="flex gap-3 flex-wrap">
        <Link
          href="/dashboard/student/timetable"
          className="flex items-center gap-2 text-sm text-ink surface-card px-4 py-2.5 hover:shadow-md hover:-translate-y-0.5 transition-all"
        >
          <Clock size={15} className="text-brass" /> View timetable <ArrowRight size={13} className="text-ink/40" />
        </Link>
        <Link
          href="/dashboard/student/exams"
          className="flex items-center gap-2 text-sm text-ink surface-card px-4 py-2.5 hover:shadow-md hover:-translate-y-0.5 transition-all"
        >
          <PenSquare size={15} className="text-brass" /> View grades <ArrowRight size={13} className="text-ink/40" />
        </Link>
        <Link
          href="/dashboard/student/fees"
          className="flex items-center gap-2 text-sm text-ink surface-card px-4 py-2.5 hover:shadow-md hover:-translate-y-0.5 transition-all"
        >
          <Wallet size={15} className="text-brass" /> Pay fees <ArrowRight size={13} className="text-ink/40" />
        </Link>
      </div>
    </div>
  );
}
