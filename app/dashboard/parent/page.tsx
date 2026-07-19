"use client";

import Link from "next/link";
import { ChildSwitcher, useActiveChild } from "@/components/parent/ChildSwitcher";
import { CalendarCheck, PenSquare, Wallet, ArrowRight } from "lucide-react";

export default function ParentDashboardPage() {
  const { activeChild, loading } = useActiveChild();

  return (
    <div className="space-y-6">
      <div className="gradient-ink rounded-lg p-6 shadow-lg relative overflow-hidden ring-1 ring-inset ring-white/5">
        <div className="absolute -right-8 -top-8 h-48 w-48 glow-brass" />
        <div className="absolute -right-16 top-16 h-40 w-40 glow-sage" />
        <div className="relative">
          <p className="font-mono text-xs uppercase tracking-widest text-brass mb-1.5">
            {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
          </p>
          <h1 className="font-display text-3xl text-paper">Follow your child&apos;s progress.</h1>
          <p className="text-paper/50 text-sm mt-1.5">
            {activeChild ? `Currently viewing ${activeChild.name}` : "Select a child below to get started"}
          </p>
        </div>
      </div>

      <div className="surface-card p-4">
        <ChildSwitcher />
      </div>

      {!loading && activeChild && (
        <>
          <div className="surface-card p-6">
            <p className="font-mono text-xs uppercase tracking-widest text-ink/50 mb-1">Currently viewing</p>
            <p className="font-display text-xl text-ink">{activeChild.name}</p>
            <p className="text-ink/50 text-sm mt-1">{activeChild.className} · Roll #{activeChild.rollNumber} · {activeChild.relation}</p>
          </div>

          <div className="flex gap-3 flex-wrap">
            <Link
              href="/dashboard/parent/attendance"
              className="flex items-center gap-2 text-sm text-ink surface-card px-4 py-2.5 hover:shadow-md hover:-translate-y-0.5 transition-all"
            >
              <CalendarCheck size={15} className="text-brass" /> Attendance <ArrowRight size={13} className="text-ink/40" />
            </Link>
            <Link
              href="/dashboard/parent/exams"
              className="flex items-center gap-2 text-sm text-ink surface-card px-4 py-2.5 hover:shadow-md hover:-translate-y-0.5 transition-all"
            >
              <PenSquare size={15} className="text-brass" /> Results & datesheets <ArrowRight size={13} className="text-ink/40" />
            </Link>
            <Link
              href="/dashboard/parent/fees"
              className="flex items-center gap-2 text-sm text-ink surface-card px-4 py-2.5 hover:shadow-md hover:-translate-y-0.5 transition-all"
            >
              <Wallet size={15} className="text-brass" /> Fee vouchers <ArrowRight size={13} className="text-ink/40" />
            </Link>
          </div>
        </>
      )}

      {!loading && !activeChild && (
        <p className="text-ink/40 text-sm">No students are linked to this account yet. Contact the school office.</p>
      )}
    </div>
  );
}
