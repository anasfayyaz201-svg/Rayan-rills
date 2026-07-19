"use client";

import { useEffect, useState, useCallback } from "react";
import { Plus, X } from "lucide-react";

type Subject = { id: string; name: string };
type Section = { id: string; name: string; class: { name: string } };
type Assignment = { subjectId: string; subjectName: string; sectionId: string; sectionLabel: string };
type Homework = {
  id: string;
  title: string;
  description: string | null;
  dueDate: string;
  subject: Subject;
  teacher: { name: string };
  section: { name: string; class: { name: string } };
};

export function HomeworkBoard() {
  const [homework, setHomework] = useState<Homework[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ subjectId: "", sectionId: "", title: "", description: "", dueDate: "" });

  // Non-empty only for a TEACHER session — when present, the form is
  // constrained to these exact subject+section pairs. Empty for Admin,
  // who gets unrestricted independent subject/section pickers.
  const isConstrained = assignments.length > 0;

  const loadData = useCallback(async () => {
    setLoading(true);
    const [hRes, sRes, secRes, aRes] = await Promise.all([
      fetch("/api/homework"),
      fetch("/api/subjects"),
      fetch("/api/sections"),
      fetch("/api/teacher/assignments"),
    ]);
    if (hRes.ok) setHomework((await hRes.json()).homework);
    if (sRes.ok) setSubjects((await sRes.json()).subjects);
    if (secRes.ok) setSections((await secRes.json()).sections);
    if (aRes.ok) setAssignments((await aRes.json()).assignments);
    setLoading(false);
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const res = await fetch("/api/homework", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(typeof data.error === "string" ? data.error : "Couldn't add homework.");
      setSubmitting(false);
      return;
    }
    setForm({ subjectId: "", sectionId: "", title: "", description: "", dueDate: "" });
    setModalOpen(false);
    setSubmitting(false);
    loadData();
  }

  function selectAssignment(key: string) {
    const [subjectId, sectionId] = key.split("::");
    setForm((f) => ({ ...f, subjectId, sectionId }));
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl text-ink">Homework</h1>
          <p className="text-ink/50 text-sm mt-1">{loading ? "Loading…" : `${homework.length} assignments`}</p>
        </div>
        <button onClick={() => setModalOpen(true)} className="flex items-center gap-2 btn-primary rounded-md px-4 py-2.5 text-sm font-medium">
          <Plus size={16} /> Assign homework
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {!loading && homework.length === 0 && (
          <p className="text-ink/40 col-span-2 text-center py-10">No homework assigned yet.</p>
        )}
        {homework.map((h) => (
          <div key={h.id} className="surface-card p-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs uppercase tracking-widest text-brass">{h.subject.name}</span>
              <span className="text-xs text-ink/50 font-mono">Due {new Date(h.dueDate).toLocaleDateString()}</span>
            </div>
            <p className="font-display text-lg text-ink mt-2">{h.title}</p>
            {h.description && <p className="text-sm text-ink/60 mt-1">{h.description}</p>}
            <div className="flex items-center justify-between mt-3">
              <p className="text-xs text-ink/40">Assigned by {h.teacher.name}</p>
              <p className="text-xs text-ink/40 font-mono">{h.section.class.name} · {h.section.name}</p>
            </div>
          </div>
        ))}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm flex items-center justify-center z-20 px-4">
          <div className="surface-card w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-display text-xl text-ink">Assign homework</h2>
              <button onClick={() => setModalOpen(false)} className="text-ink/50 hover:text-ink"><X size={18} /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              {isConstrained ? (
                <div>
                  <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Class</label>
                  <select
                    required
                    value={form.subjectId && form.sectionId ? `${form.subjectId}::${form.sectionId}` : ""}
                    onChange={(e) => selectAssignment(e.target.value)}
                    className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass"
                  >
                    <option value="">Select…</option>
                    {assignments.map((a) => (
                      <option key={`${a.subjectId}::${a.sectionId}`} value={`${a.subjectId}::${a.sectionId}`}>
                        {a.subjectName} · {a.sectionLabel}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <>
                  <div>
                    <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Subject</label>
                    <select required value={form.subjectId} onChange={(e) => setForm((f) => ({ ...f, subjectId: e.target.value }))}
                      className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass">
                      <option value="">Select…</option>
                      {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Section</label>
                    <select required value={form.sectionId} onChange={(e) => setForm((f) => ({ ...f, sectionId: e.target.value }))}
                      className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass">
                      <option value="">Select…</option>
                      {sections.map((s) => <option key={s.id} value={s.id}>{s.class.name} · {s.name}</option>)}
                    </select>
                  </div>
                </>
              )}
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Title</label>
                <input required value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass" />
              </div>
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Description</label>
                <textarea value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass" rows={2} />
              </div>
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Due date</label>
                <input type="date" required value={form.dueDate} onChange={(e) => setForm((f) => ({ ...f, dueDate: e.target.value }))}
                  className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass" />
              </div>
              {error && <p className="text-sm text-red-700 border-l-2 border-red-700 pl-3">{error}</p>}
              <button type="submit" disabled={submitting} className="w-full btn-gold rounded-md py-2.5 font-medium disabled:opacity-50">
                {submitting ? "Saving…" : "Assign homework"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
