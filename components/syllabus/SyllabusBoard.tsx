"use client";

import { useEffect, useState, useCallback } from "react";
import { Plus, X } from "lucide-react";

type Subject = { id: string; name: string };
type SyllabusItem = {
  id: string;
  title: string;
  description: string | null;
  isCompleted: boolean;
  plannedDate: string | null;
  subject: Subject;
};

export function SyllabusBoard() {
  const [items, setItems] = useState<SyllabusItem[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [ownSubjects, setOwnSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toggleError, setToggleError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ subjectId: "", title: "", description: "", plannedDate: "" });

  const loadData = useCallback(async () => {
    setLoading(true);
    const [iRes, sRes, aRes] = await Promise.all([
      fetch("/api/syllabus"),
      fetch("/api/subjects"),
      fetch("/api/teacher/assignments"),
    ]);
    if (iRes.ok) setItems((await iRes.json()).items);
    if (sRes.ok) setSubjects((await sRes.json()).subjects);
    if (aRes.ok) {
      const { assignments } = await aRes.json();
      const uniqueSubjects = Array.from(
        new Map(
          assignments.map((a: { subjectId: string; subjectName: string }) => [a.subjectId, { id: a.subjectId, name: a.subjectName }])
        ).values()
      ) as Subject[];
      setOwnSubjects(uniqueSubjects);
    }
    setLoading(false);
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  async function toggleComplete(item: SyllabusItem) {
    const previousState = item.isCompleted;
    setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, isCompleted: !previousState } : i)));
    setToggleError(null);

    const res = await fetch(`/api/syllabus/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isCompleted: !previousState }),
    });

    if (!res.ok) {
      // Revert the optimistic change — it didn't actually save — and tell
      // the user why, instead of leaving a checkbox that silently resets
      // itself next time the page loads.
      setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, isCompleted: previousState } : i)));
      const data = await res.json().catch(() => null);
      setToggleError(typeof data?.error === "string" ? data.error : "Couldn't save that change.");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const res = await fetch("/api/syllabus", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(typeof data.error === "string" ? data.error : "Couldn't add topic.");
      setSubmitting(false);
      return;
    }
    setForm({ subjectId: "", title: "", description: "", plannedDate: "" });
    setModalOpen(false);
    setSubmitting(false);
    loadData();
  }

  const grouped = subjects.map((s) => ({ subject: s, items: items.filter((i) => i.subject.id === s.id) }));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl text-ink">Syllabus</h1>
          <p className="text-ink/50 text-sm mt-1">Track curriculum coverage by subject.</p>
        </div>
        <button onClick={() => setModalOpen(true)} className="flex items-center gap-2 btn-primary rounded-md px-4 py-2.5 text-sm font-medium">
          <Plus size={16} /> Add topic
        </button>
      </div>

      {toggleError && (
        <p className="text-sm text-red-700 border-l-2 border-red-700 pl-3 bg-red-50 py-2">{toggleError}</p>
      )}

      <div className="space-y-4">
        {!loading && items.length === 0 && (
          <p className="text-ink/40 text-center py-10">No syllabus topics added yet.</p>
        )}
        {grouped.filter((g) => g.items.length > 0).map((g) => {
          const completedCount = g.items.filter((i) => i.isCompleted).length;
          return (
            <div key={g.subject.id} className="surface-card">
              <div className="px-4 py-3 border-b border-rule flex items-center justify-between">
                <span className="font-display text-ink">{g.subject.name}</span>
                <span className="font-mono text-xs text-ink/50">{completedCount}/{g.items.length} complete</span>
              </div>
              <div className="divide-y divide-rule">
                {g.items.map((item) => (
                  <label key={item.id} className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-ink/5">
                    <input type="checkbox" checked={item.isCompleted} onChange={() => toggleComplete(item)} className="accent-sage" />
                    <span className={`text-sm flex-1 ${item.isCompleted ? "line-through text-ink/40" : "text-ink"}`}>
                      {item.title}
                    </span>
                    {item.plannedDate && (
                      <span className="text-xs font-mono text-ink/40">
                        {new Date(item.plannedDate).toLocaleDateString()}
                      </span>
                    )}
                  </label>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm flex items-center justify-center z-20 px-4">
          <div className="surface-card w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-display text-xl text-ink">Add syllabus topic</h2>
              <button onClick={() => setModalOpen(false)} className="text-ink/50 hover:text-ink"><X size={18} /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Subject</label>
                <select required value={form.subjectId} onChange={(e) => setForm((f) => ({ ...f, subjectId: e.target.value }))}
                  className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass">
                  <option value="">Select…</option>
                  {(ownSubjects.length > 0 ? ownSubjects : subjects).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Topic title</label>
                <input required value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass" />
              </div>
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Planned date</label>
                <input type="date" value={form.plannedDate} onChange={(e) => setForm((f) => ({ ...f, plannedDate: e.target.value }))}
                  className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass" />
              </div>
              {error && <p className="text-sm text-red-700 border-l-2 border-red-700 pl-3">{error}</p>}
              <button type="submit" disabled={submitting} className="w-full btn-gold rounded-md py-2.5 font-medium disabled:opacity-50">
                {submitting ? "Saving…" : "Add topic"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
