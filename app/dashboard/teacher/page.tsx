"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Users, BookOpen, ClipboardCheck, ArrowRight, CalendarCheck, PenSquare } from "lucide-react";
import { StatCard } from "@/components/dashboard/StatCard";

type Summary = {
  sections: number;
  students: number;
  pendingGrading: number;
  assignments: { subject: string; section: string }[];
};

export default function TeacherDashboardPage() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [greeting, setGreeting] = useState("");

  useEffect(() => {
    fetch("/api/teacher/summary").then((r) => r.json()).then(setSummary);
    const hour = new Date().getHours();
    setGreeting(hour < 12 ? "Good morning." : hour < 17 ? "Good afternoon." : "Good evening.");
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
          <h1 className="font-display text-3xl text-paper">{greeting}</h1>
          <p className="text-paper/50 text-sm mt-1.5">
            {summary ? `${summary.sections} sections · ${summary.students} students · ${summary.pendingGrading} awaiting grading` : "Loading your day…"}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          icon={BookOpen}
          label="Sections"
          value={summary?.sections ?? 0}
          accent="ink"
          sub={[{ label: "Assigned", value: summary?.assignments.length ?? 0 }]}
        />
        <StatCard
          icon={Users}
          label="Students"
          value={summary?.students ?? 0}
          accent="sage"
          sub={[{ label: "Across your classes", value: summary?.sections ?? 0 }]}
        />
        <StatCard
          icon={ClipboardCheck}
          label="Pending grading"
          value={summary?.pendingGrading ?? 0}
          accent="brass"
          sub={[{ label: "Ungraded submissions", value: summary?.pendingGrading ?? 0 }]}
        />
      </div>

      <div className="surface-card p-6">
        <p className="font-mono text-xs uppercase tracking-widest text-ink/50 mb-4">Your assignments</p>
        {!summary || summary.assignments.length === 0 ? (
          <p className="text-ink/40 text-sm">No subjects assigned yet.</p>
        ) : (
          <ul className="divide-y divide-rule">
            {summary.assignments.map((a, i) => (
              <li key={i} className="py-2.5 flex items-center justify-between text-sm">
                <span className="text-ink">{a.subject}</span>
                <span className="text-ink/50 font-mono text-xs">Section {a.section}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex gap-3 flex-wrap">
        <Link
          href="/dashboard/teacher/attendance"
          className="flex items-center gap-2 text-sm text-ink surface-card px-4 py-2.5 hover:shadow-md hover:-translate-y-0.5 transition-all"
        >
          <CalendarCheck size={15} className="text-brass" /> Mark attendance <ArrowRight size={13} className="text-ink/40" />
        </Link>
        <Link
          href="/dashboard/teacher/exams"
          className="flex items-center gap-2 text-sm text-ink surface-card px-4 py-2.5 hover:shadow-md hover:-translate-y-0.5 transition-all"
        >
          <PenSquare size={15} className="text-brass" /> Grade work <ArrowRight size={13} className="text-ink/40" />
        </Link>
      </div>
    </div>
  );
}
