"use client";

import { useEffect, useState, useCallback } from "react";
import { Plus, X, BookOpen, Layers, Users } from "lucide-react";
import { StatCard } from "@/components/dashboard/StatCard";

type Section = { id: string; name: string; _count: { students: number } };
type ClassRow = { id: string; name: string; sections: Section[] };

export default function ClassesPage() {
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [classModalOpen, setClassModalOpen] = useState(false);
  const [sectionTarget, setSectionTarget] = useState<ClassRow | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [className, setClassName] = useState("");
  const [sectionName, setSectionName] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/classes");
    if (res.ok) setClasses((await res.json()).classes);
    setLoading(false);
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  async function handleCreateClass(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const res = await fetch("/api/classes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: className }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(typeof data.error === "string" ? data.error : "Couldn't create class.");
      setSubmitting(false);
      return;
    }
    setClassName("");
    setClassModalOpen(false);
    setSubmitting(false);
    loadData();
  }

  async function handleCreateSection(e: React.FormEvent) {
    e.preventDefault();
    if (!sectionTarget) return;
    setError(null);
    setSubmitting(true);
    const res = await fetch(`/api/classes/${sectionTarget.id}/sections`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: sectionName }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(typeof data.error === "string" ? data.error : "Couldn't create section.");
      setSubmitting(false);
      return;
    }
    setSectionName("");
    setSectionTarget(null);
    setSubmitting(false);
    loadData();
  }

  const totalSections = classes.reduce((sum, c) => sum + c.sections.length, 0);
  const totalStudents = classes.reduce(
    (sum, c) => sum + c.sections.reduce((s, sec) => s + sec._count.students, 0),
    0
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl text-ink">Classes & Sections</h1>
          <p className="text-ink/50 text-sm mt-1">
            {loading ? "Loading…" : `${classes.length} classes this session`}
          </p>
        </div>
        <button
          onClick={() => setClassModalOpen(true)}
          className="flex items-center gap-2 btn-primary rounded-md px-4 py-2.5 text-sm font-medium"
        >
          <Plus size={16} /> Add class
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard icon={BookOpen} label="Classes" value={classes.length} accent="ink" sub={[{ label: "This session", value: classes.length }]} />
        <StatCard icon={Layers} label="Sections" value={totalSections} accent="brass" sub={[{ label: "Across all classes", value: totalSections }]} />
        <StatCard icon={Users} label="Students" value={totalStudents} accent="sage" sub={[{ label: "Enrolled total", value: totalStudents }]} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {!loading && classes.length === 0 && (
          <p className="text-ink/40 col-span-2 text-center py-10">
            No classes yet. Add your first class (e.g. &quot;Grade 9&quot;) to get started.
          </p>
        )}
        {classes.map((c) => (
          <div key={c.id} className="surface-card overflow-hidden">
            <div className="px-5 py-4 border-b border-rule flex items-center justify-between bg-ink/[0.02]">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-lg gradient-ink flex items-center justify-center shadow-sm ring-1 ring-inset ring-brass/20 shrink-0">
                  <BookOpen size={16} strokeWidth={1.75} className="text-brass-light" />
                </div>
                <span className="font-display text-lg text-ink">{c.name}</span>
              </div>
              <button
                onClick={() => setSectionTarget(c)}
                className="text-xs text-brass hover:underline shrink-0"
              >
                + Add section
              </button>
            </div>
            <div className="p-4 space-y-2">
              {c.sections.length === 0 && (
                <p className="text-xs text-ink/30 text-center py-4">No sections yet</p>
              )}
              {c.sections.map((s) => (
                <div key={s.id} className="flex items-center justify-between border border-rule rounded-md px-4 py-2.5 bg-paper hover:shadow-sm transition-shadow">
                  <span className="text-sm text-ink font-medium">Section {s.name}</span>
                  <span className="flex items-center gap-1.5 text-xs text-ink/50 font-mono">
                    <Users size={12} /> {s._count.students}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {classModalOpen && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm flex items-center justify-center z-20 px-4">
          <div className="surface-card w-full max-w-sm p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-display text-xl text-ink">Add class</h2>
              <button onClick={() => setClassModalOpen(false)} className="text-ink/50 hover:text-ink"><X size={18} /></button>
            </div>
            <form onSubmit={handleCreateClass} className="space-y-4">
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Class name</label>
                <input
                  required
                  autoFocus
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  placeholder="e.g. Grade 10"
                  className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass"
                />
              </div>
              {error && <p className="text-sm text-red-700 border-l-2 border-red-700 pl-3">{error}</p>}
              <button type="submit" disabled={submitting} className="w-full btn-gold rounded-md py-2.5 font-medium disabled:opacity-50">
                {submitting ? "Adding…" : "Add class"}
              </button>
            </form>
          </div>
        </div>
      )}

      {sectionTarget && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm flex items-center justify-center z-20 px-4">
          <div className="surface-card w-full max-w-sm p-6">
            <div className="flex items-center justify-between mb-2">
              <h2 className="font-display text-xl text-ink">Add section to {sectionTarget.name}</h2>
              <button onClick={() => setSectionTarget(null)} className="text-ink/50 hover:text-ink"><X size={18} /></button>
            </div>
            <form onSubmit={handleCreateSection} className="space-y-4 mt-4">
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Section name</label>
                <input
                  required
                  autoFocus
                  value={sectionName}
                  onChange={(e) => setSectionName(e.target.value)}
                  placeholder="e.g. B"
                  className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass"
                />
              </div>
              {error && <p className="text-sm text-red-700 border-l-2 border-red-700 pl-3">{error}</p>}
              <button type="submit" disabled={submitting} className="w-full btn-gold rounded-md py-2.5 font-medium disabled:opacity-50">
                {submitting ? "Adding…" : "Add section"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
