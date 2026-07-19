"use client";

import { useEffect, useState, useCallback } from "react";
import { Plus, X, Trash2, BookMarked } from "lucide-react";

type Subject = { id: string; name: string; code: string | null };

const ACCENTS = [
  "gradient-brass text-[#23180A] ring-1 ring-inset ring-white/30",
  "bg-gradient-to-br from-sage-light to-sage text-paper ring-1 ring-inset ring-white/15",
  "bg-gradient-to-br from-ink-soft to-ink text-brass-light ring-1 ring-inset ring-white/10",
];

export default function SubjectsPage() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ name: "", code: "" });

  const loadData = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/subjects");
    if (res.ok) setSubjects((await res.json()).subjects);
    setLoading(false);
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const res = await fetch("/api/subjects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: form.name, code: form.code || undefined }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(typeof data.error === "string" ? data.error : "Couldn't add subject.");
      setSubmitting(false);
      return;
    }
    setForm({ name: "", code: "" });
    setModalOpen(false);
    setSubmitting(false);
    loadData();
  }

  async function handleDelete(id: string) {
    setDeleteError(null);
    const res = await fetch(`/api/subjects/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json();
      setDeleteError(typeof data.error === "string" ? data.error : "Couldn't delete subject.");
      return;
    }
    loadData();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl text-ink">Subjects</h1>
          <p className="text-ink/50 text-sm mt-1">
            {loading ? "Loading…" : `${subjects.length} subjects`} · Admin &amp; Super Admin only
          </p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="flex items-center gap-2 btn-primary rounded-md px-4 py-2.5 text-sm font-medium"
        >
          <Plus size={16} /> Add subject
        </button>
      </div>

      {deleteError && (
        <p className="text-sm text-red-700 border-l-2 border-red-700 pl-3 bg-red-50 py-2">{deleteError}</p>
      )}

      {!loading && subjects.length === 0 ? (
        <div className="surface-card p-10 text-center text-ink/40">No subjects yet.</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {subjects.map((s, i) => (
            <div key={s.id} className="surface-card p-5 flex items-center gap-4 group">
              <div className={`h-11 w-11 rounded-lg flex items-center justify-center shrink-0 shadow-sm ${ACCENTS[i % ACCENTS.length]}`}>
                <BookMarked size={19} strokeWidth={1.75} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-display text-base text-ink truncate">{s.name}</p>
                <p className="text-xs text-ink/40 font-mono mt-0.5">{s.code ?? "No code"}</p>
              </div>
              <button
                onClick={() => handleDelete(s.id)}
                className="text-ink/20 hover:text-red-700 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm flex items-center justify-center z-20 px-4">
          <div className="surface-card w-full max-w-sm p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-display text-xl text-ink">Add subject</h2>
              <button onClick={() => setModalOpen(false)} className="text-ink/50 hover:text-ink"><X size={18} /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Subject name</label>
                <input
                  required
                  autoFocus
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="e.g. Chemistry"
                  className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass"
                />
              </div>
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Code (optional)</label>
                <input
                  value={form.code}
                  onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
                  placeholder="e.g. CHEM101"
                  className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass"
                />
              </div>
              {error && <p className="text-sm text-red-700 border-l-2 border-red-700 pl-3">{error}</p>}
              <button type="submit" disabled={submitting} className="w-full btn-gold rounded-md py-2.5 font-medium disabled:opacity-50">
                {submitting ? "Adding…" : "Add subject"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
