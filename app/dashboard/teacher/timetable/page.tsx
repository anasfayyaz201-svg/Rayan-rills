"use client";

import { useEffect, useState } from "react";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

type Entry = {
  id: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  room: string | null;
  subject: { name: string };
  section: { name: string; class: { name: string } };
};

export default function TeacherTimetablePage() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/teacher/timetable")
      .then((r) => r.json())
      .then((d) => setEntries(d.entries))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl text-ink">My Timetable</h1>
        <p className="text-ink/50 text-sm mt-1">Your weekly teaching schedule.</p>
      </div>

      {loading && <p className="text-ink/40">Loading…</p>}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {DAYS.map((day, i) => {
          const dayEntries = entries.filter((e) => e.dayOfWeek === i);
          if (!loading && dayEntries.length === 0) return null;
          return (
            <div key={day} className="surface-card">
              <div className="px-4 py-3 border-b border-rule font-mono text-xs uppercase tracking-widest text-ink/50">
                {day}
              </div>
              <div className="p-3 space-y-2">
                {dayEntries.map((entry) => (
                  <div key={entry.id} className="border border-rule rounded-sm p-2.5 bg-[#F4F1E9]">
                    <p className="text-sm text-ink">{entry.subject.name}</p>
                    <p className="text-xs text-ink/50 font-mono">
                      {entry.startTime}–{entry.endTime} · {entry.section.class.name} {entry.section.name}
                      {entry.room && ` · ${entry.room}`}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
        {!loading && entries.length === 0 && (
          <p className="text-ink/40 col-span-full text-center py-10">No classes assigned yet.</p>
        )}
      </div>
    </div>
  );
}
