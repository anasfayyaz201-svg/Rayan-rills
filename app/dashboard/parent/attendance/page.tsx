"use client";

import { useEffect, useState } from "react";
import { ChildSwitcher, useActiveChild } from "@/components/parent/ChildSwitcher";

type AttendanceRecord = { id: string; date: string; status: string };

const STATUS_COLOR: Record<string, string> = {
  PRESENT: "bg-sage/15 text-sage",
  ABSENT: "bg-red-100 text-red-700",
  LEAVE: "bg-brass/15 text-brass",
  LATE: "bg-brass/15 text-brass",
  HALF_DAY: "bg-ink/10 text-ink/60",
};

export default function ParentAttendancePage() {
  const { activeChild } = useActiveChild();
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!activeChild) return;
    setLoading(true);
    fetch(`/api/parent/attendance?studentId=${activeChild.id}`)
      .then((r) => r.json())
      .then((d) => setRecords(d.records ?? []))
      .finally(() => setLoading(false));
  }, [activeChild]);

  const presentCount = records.filter((r) => r.status === "PRESENT").length;
  const pct = records.length > 0 ? Math.round((presentCount / records.length) * 100) : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl text-ink">Attendance</h1>
        <p className="text-ink/50 text-sm mt-1">
          {pct != null ? `${pct}% present over last ${records.length} recorded days` : "No attendance recorded yet."}
        </p>
      </div>
      <ChildSwitcher />
      <div className="surface-card overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-rule bg-ink/5 text-left">
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Date</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Status</th>
            </tr>
          </thead>
          <tbody>
            {!loading && records.length === 0 && (
              <tr><td colSpan={2} className="px-5 py-10 text-center text-ink/40">No records yet.</td></tr>
            )}
            {records.map((r) => (
              <tr key={r.id} className="border-b border-rule last:border-0">
                <td className="px-5 py-3 text-ink/70 font-mono text-xs">{new Date(r.date).toLocaleDateString()}</td>
                <td className="px-5 py-3"><span className={`text-xs font-mono px-2 py-0.5 rounded-sm ${STATUS_COLOR[r.status]}`}>{r.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
