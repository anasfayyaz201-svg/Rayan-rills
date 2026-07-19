"use client";

import { useEffect, useState } from "react";

type Homework = {
  id: string;
  title: string;
  description: string | null;
  dueDate: string;
  subject: { name: string };
  teacher: { name: string };
};

export default function StudentHomeworkPage() {
  const [homework, setHomework] = useState<Homework[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/student/homework").then((r) => r.json()).then((d) => setHomework(d.homework)).finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl text-ink">Homework</h1>
        <p className="text-ink/50 text-sm mt-1">{loading ? "Loading…" : `${homework.length} assignments`}</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {!loading && homework.length === 0 && <p className="text-ink/40 col-span-2 text-center py-10">No homework assigned yet.</p>}
        {homework.map((h) => (
          <div key={h.id} className="surface-card p-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs uppercase tracking-widest text-brass">{h.subject.name}</span>
              <span className="text-xs text-ink/50 font-mono">Due {new Date(h.dueDate).toLocaleDateString()}</span>
            </div>
            <p className="font-display text-lg text-ink mt-2">{h.title}</p>
            {h.description && <p className="text-sm text-ink/60 mt-1">{h.description}</p>}
            <p className="text-xs text-ink/40 mt-3">Assigned by {h.teacher.name}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
