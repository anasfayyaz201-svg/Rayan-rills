"use client";

import { useEffect, useState, useCallback } from "react";
import { Check } from "lucide-react";

type Section = { id: string; name: string; class: { name: string } };
type StudentRow = { id: string; name: string; rollNumber: string; status: string | null };

const STATUSES = ["PRESENT", "ABSENT", "LEAVE", "LATE", "HALF_DAY"] as const;
const STATUS_SHORT: Record<string, string> = {
  PRESENT: "P",
  ABSENT: "A",
  LEAVE: "L",
  LATE: "LT",
  HALF_DAY: "HD",
};

export function AttendanceBoard() {
  const [sections, setSections] = useState<Section[]>([]);
  const [sectionsLoaded, setSectionsLoaded] = useState(false);
  const [sectionId, setSectionId] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/sections")
      .then((r) => r.json())
      .then((d) => {
        setSections(d.sections);
        if (d.sections[0]) setSectionId(d.sections[0].id);
      })
      .finally(() => setSectionsLoaded(true));
  }, []);

  const loadStudents = useCallback(async () => {
    if (!sectionId || !date) return;
    setLoading(true);
    setSaved(false);
    const res = await fetch(`/api/attendance?sectionId=${sectionId}&date=${date}`);
    if (res.ok) setStudents((await res.json()).students);
    setLoading(false);
  }, [sectionId, date]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  function setStatus(studentId: string, status: string) {
    setStudents((prev) => prev.map((s) => (s.id === studentId ? { ...s, status } : s)));
  }

  function markAll(status: string) {
    setStudents((prev) => prev.map((s) => ({ ...s, status })));
  }

  async function handleSave() {
    setSaving(true);
    setSaveError(null);
    const records = students.filter((s) => s.status).map((s) => ({ studentId: s.id, status: s.status }));
    const res = await fetch("/api/attendance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date, records }),
    });
    setSaving(false);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setSaveError(typeof data?.error === "string" ? data.error : "Couldn't save attendance.");
      return;
    }
    setSaved(true);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl text-ink">Attendance</h1>
        <p className="text-ink/50 text-sm mt-1">Mark daily attendance by class and section.</p>
      </div>

      {sectionsLoaded && sections.length === 0 && (
        <div className="surface-card p-8 text-center">
          <p className="text-ink/60">
            You&apos;re not assigned to any class yet.
          </p>
          <p className="text-ink/40 text-sm mt-1">
            Ask your admin to assign you to a subject and section before you can mark attendance.
          </p>
        </div>
      )}

      {sections.length > 0 && (
      <>
      <div className="flex flex-wrap items-end gap-4 surface-card p-4">
        <div>
          <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Section</label>
          <select
            value={sectionId}
            onChange={(e) => setSectionId(e.target.value)}
            className="mt-1.5 block border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass min-w-[180px]"
          >
            {sections.map((s) => (
              <option key={s.id} value={s.id}>{s.class.name} · {s.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Date</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="mt-1.5 block border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass"
          />
        </div>
        <div className="flex gap-2 ml-auto">
          <button onClick={() => markAll("PRESENT")} className="text-xs px-3 py-2 rounded-sm bg-sage/10 text-sage hover:bg-sage/20">
            Mark all present
          </button>
          <button onClick={() => markAll("ABSENT")} className="text-xs px-3 py-2 rounded-sm bg-ink/5 text-ink/60 hover:bg-ink/10">
            Mark all absent
          </button>
        </div>
      </div>

      <div className="surface-card overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-rule bg-ink/5 text-left">
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Roll #</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Name</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Status</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr><td colSpan={3} className="px-5 py-8 text-center text-ink/40">Loading…</td></tr>
            )}
            {!loading && students.length === 0 && (
              <tr><td colSpan={3} className="px-5 py-8 text-center text-ink/40">No students in this section.</td></tr>
            )}
            {!loading && students.map((s) => (
              <tr key={s.id} className="border-b border-rule last:border-0">
                <td className="px-5 py-3 font-mono text-ink/70">{s.rollNumber}</td>
                <td className="px-5 py-3 text-ink">{s.name}</td>
                <td className="px-5 py-3">
                  <div className="flex gap-1.5">
                    {STATUSES.map((st) => (
                      <button
                        key={st}
                        onClick={() => setStatus(s.id, st)}
                        className={`w-9 h-8 rounded-sm text-xs font-mono transition-colors ${
                          s.status === st
                            ? "bg-ink text-paper"
                            : "bg-ink/5 text-ink/50 hover:bg-ink/10"
                        }`}
                      >
                        {STATUS_SHORT[st]}
                      </button>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {!loading && students.length > 0 && (
        <div className="flex items-center gap-4">
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 btn-gold rounded-md px-5 py-2.5 font-medium disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save attendance"}
          </button>
          {saved && (
            <span className="flex items-center gap-1 text-sage text-sm">
              <Check size={15} /> Saved
            </span>
          )}
          {saveError && (
            <span className="text-sm text-red-700">{saveError}</span>
          )}
        </div>
      )}
      </>
      )}
    </div>
  );
}
