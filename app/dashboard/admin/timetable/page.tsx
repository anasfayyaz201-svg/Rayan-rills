"use client";

import { useEffect, useState, useCallback } from "react";
import { Plus, X, Trash2 } from "lucide-react";

type Section = { id: string; name: string; class: { name: string } };
type Subject = { id: string; name: string };
type Entry = {
  id: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  room: string | null;
  subject: Subject;
};

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default function TimetablePage() {
  const [sections, setSections] = useState<Section[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [sectionId, setSectionId] = useState("");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    subjectId: "",
    dayOfWeek: "1",
    startTime: "08:00",
    endTime: "08:45",
    room: "",
  });

  useEffect(() => {
    Promise.all([fetch("/api/sections"), fetch("/api/subjects")]).then(async ([sRes, subRes]) => {
      if (sRes.ok) {
        const d = await sRes.json();
        setSections(d.sections);
        if (d.sections[0]) setSectionId(d.sections[0].id);
      }
      if (subRes.ok) setSubjects((await subRes.json()).subjects);
    });
  }, []);

  const loadEntries = useCallback(async () => {
    if (!sectionId) return;
    setLoading(true);
    const res = await fetch(`/api/timetable?sectionId=${sectionId}`);
    if (res.ok) setEntries((await res.json()).entries);
    setLoading(false);
  }, [sectionId]);

  useEffect(() => {
    loadEntries();
  }, [loadEntries]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const res = await fetch("/api/timetable", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, sectionId, dayOfWeek: Number(form.dayOfWeek) }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(typeof data.error === "string" ? data.error : "Couldn't add period.");
      setSubmitting(false);
      return;
    }
    setForm({ subjectId: "", dayOfWeek: "1", startTime: "08:00", endTime: "08:45", room: "" });
    setModalOpen(false);
    setSubmitting(false);
    loadEntries();
  }

  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function handleDelete(id: string) {
    setDeleteError(null);
    const res = await fetch(`/api/timetable/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setDeleteError(typeof data?.error === "string" ? data.error : "Couldn't delete that period.");
      return;
    }
    loadEntries();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl text-ink">Timetable & Staffing</h1>
          <p className="text-ink/50 text-sm mt-1">Weekly schedule per section.</p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="flex items-center gap-2 btn-primary rounded-md px-4 py-2.5 text-sm font-medium"
        >
          <Plus size={16} /> Add period
        </button>
      </div>

      {deleteError && (
        <p className="text-sm text-red-700 border-l-2 border-red-700 pl-3 bg-red-50 py-2">{deleteError}</p>
      )}

      <div>
        <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Section</label>
        <select
          value={sectionId}
          onChange={(e) => setSectionId(e.target.value)}
          className="mt-1.5 block border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass min-w-[200px]"
        >
          {sections.map((s) => (
            <option key={s.id} value={s.id}>{s.class.name} · {s.name}</option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {DAYS.map((day, i) => {
          const dayEntries = entries.filter((e) => e.dayOfWeek === i);
          return (
            <div key={day} className="surface-card">
              <div className="px-4 py-3 border-b border-rule font-mono text-xs uppercase tracking-widest text-ink/50">
                {day}
              </div>
              <div className="p-3 space-y-2 min-h-[80px]">
                {loading && (
                  <p className="text-xs text-ink/30 text-center py-4">Loading…</p>
                )}
                {!loading && dayEntries.length === 0 && (
                  <p className="text-xs text-ink/30 text-center py-4">No classes</p>
                )}
                {dayEntries.map((entry) => (
                  <div key={entry.id} className="flex items-center justify-between border border-rule rounded-sm p-2.5 bg-[#F4F1E9]">
                    <div>
                      <p className="text-sm text-ink">{entry.subject.name}</p>
                      <p className="text-xs text-ink/50 font-mono">
                        {entry.startTime}–{entry.endTime} {entry.room && `· ${entry.room}`}
                      </p>
                    </div>
                    <button onClick={() => handleDelete(entry.id)} className="text-ink/30 hover:text-red-700">
                      <Trash2 size={14} />
                    </button>
                  </div>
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
              <h2 className="font-display text-xl text-ink">Add period</h2>
              <button onClick={() => setModalOpen(false)} className="text-ink/50 hover:text-ink">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Subject</label>
                <select
                  required
                  value={form.subjectId}
                  onChange={(e) => setForm((f) => ({ ...f, subjectId: e.target.value }))}
                  className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass"
                >
                  <option value="">Select…</option>
                  {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Day</label>
                <select
                  value={form.dayOfWeek}
                  onChange={(e) => setForm((f) => ({ ...f, dayOfWeek: e.target.value }))}
                  className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass"
                >
                  {DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Start</label>
                  <input
                    type="time"
                    required
                    value={form.startTime}
                    onChange={(e) => setForm((f) => ({ ...f, startTime: e.target.value }))}
                    className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass"
                  />
                </div>
                <div>
                  <label className="font-mono text-xs uppercase tracking-widest text-ink/50">End</label>
                  <input
                    type="time"
                    required
                    value={form.endTime}
                    onChange={(e) => setForm((f) => ({ ...f, endTime: e.target.value }))}
                    className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass"
                  />
                </div>
              </div>
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Room (optional)</label>
                <input
                  value={form.room}
                  onChange={(e) => setForm((f) => ({ ...f, room: e.target.value }))}
                  className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass"
                />
              </div>

              {error && <p className="text-sm text-red-700 border-l-2 border-red-700 pl-3">{error}</p>}

              <button
                type="submit"
                disabled={submitting}
                className="w-full btn-gold rounded-md py-2.5 font-medium disabled:opacity-50"
              >
                {submitting ? "Adding…" : "Add period"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
