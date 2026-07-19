"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Plus, X } from "lucide-react";

type Subject = { id: string; name: string };
type Section = { id: string; name: string; class: { name: string } };
type Assignment = { subjectId: string; subjectName: string; sectionId: string; sectionLabel: string };
type Assessment = {
  id: string;
  title: string;
  type: "QUIZ" | "EXAM" | "ASSIGNMENT";
  maxScore: number;
  scheduledAt: string | null;
  subject: Subject;
  submissions: { status: string }[];
};

export function ExamsList({ basePath = "/dashboard/admin/exams" }: { basePath?: string }) {
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const isConstrained = assignments.length > 0;
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    title: "",
    type: "QUIZ" as Assessment["type"],
    subjectId: "",
    sectionId: "",
    maxScore: "20",
    scheduledAt: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    const [aRes, sRes, secRes, taRes] = await Promise.all([
      fetch("/api/assessments"),
      fetch("/api/subjects"),
      fetch("/api/sections"),
      fetch("/api/teacher/assignments"),
    ]);
    if (aRes.ok) setAssessments((await aRes.json()).assessments);
    if (sRes.ok) setSubjects((await sRes.json()).subjects);
    if (secRes.ok) setSections((await secRes.json()).sections);
    if (taRes.ok) setAssignments((await taRes.json()).assignments);
    setLoading(false);
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const res = await fetch("/api/assessments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, maxScore: Number(form.maxScore) }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(typeof data.error === "string" ? data.error : "Couldn't create assessment.");
      setSubmitting(false);
      return;
    }
    setForm({ title: "", type: "QUIZ", subjectId: "", sectionId: "", maxScore: "20", scheduledAt: "" });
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
          <h1 className="font-display text-2xl text-ink">Examination</h1>
          <p className="text-ink/50 text-sm mt-1">{loading ? "Loading…" : `${assessments.length} quizzes & exams`}</p>
        </div>
        <button onClick={() => setModalOpen(true)} className="flex items-center gap-2 btn-primary rounded-md px-4 py-2.5 text-sm font-medium">
          <Plus size={16} /> New assessment
        </button>
      </div>

      <div className="surface-card overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-rule bg-ink/5 text-left">
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Title</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Type</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Subject</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Max Score</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Graded</th>
              <th className="px-5 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {!loading && assessments.length === 0 && (
              <tr><td colSpan={6} className="px-5 py-10 text-center text-ink/40">No assessments yet.</td></tr>
            )}
            {assessments.map((a) => {
              const graded = a.submissions.filter((s) => s.status === "GRADED").length;
              return (
                <tr key={a.id} className="border-b border-rule last:border-0 hover:bg-ink/5">
                  <td className="px-5 py-3 text-ink">{a.title}</td>
                  <td className="px-5 py-3 text-ink/70 font-mono text-xs uppercase">{a.type}</td>
                  <td className="px-5 py-3 text-ink/70">{a.subject.name}</td>
                  <td className="px-5 py-3 font-mono text-ink/70">{a.maxScore}</td>
                  <td className="px-5 py-3 text-ink/70">{graded}/{a.submissions.length}</td>
                  <td className="px-5 py-3">
                    <Link href={`${basePath}/${a.id}`} className="text-brass hover:underline text-sm">
                      Grade →
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm flex items-center justify-center z-20 px-4">
          <div className="surface-card w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-display text-xl text-ink">New assessment</h2>
              <button onClick={() => setModalOpen(false)} className="text-ink/50 hover:text-ink"><X size={18} /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Title</label>
                <input required value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Type</label>
                  <select value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as Assessment["type"] }))}
                    className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass">
                    <option value="QUIZ">Quiz</option>
                    <option value="EXAM">Exam</option>
                    <option value="ASSIGNMENT">Assignment</option>
                  </select>
                </div>
                <div>
                  <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Max score</label>
                  <input type="number" required value={form.maxScore} onChange={(e) => setForm((f) => ({ ...f, maxScore: e.target.value }))}
                    className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass" />
                </div>
              </div>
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
                    <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Section (who takes it)</label>
                    <select required value={form.sectionId} onChange={(e) => setForm((f) => ({ ...f, sectionId: e.target.value }))}
                      className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass">
                      <option value="">Select…</option>
                      {sections.map((s) => <option key={s.id} value={s.id}>{s.class.name} · {s.name}</option>)}
                    </select>
                  </div>
                </>
              )}
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Date (optional)</label>
                <input type="datetime-local" value={form.scheduledAt} onChange={(e) => setForm((f) => ({ ...f, scheduledAt: e.target.value }))}
                  className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass" />
              </div>
              {error && <p className="text-sm text-red-700 border-l-2 border-red-700 pl-3">{error}</p>}
              <button type="submit" disabled={submitting} className="w-full btn-gold rounded-md py-2.5 font-medium disabled:opacity-50">
                {submitting ? "Creating…" : "Create assessment"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
