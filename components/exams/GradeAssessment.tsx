"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import { Check } from "lucide-react";

type Submission = {
  id: string;
  status: string;
  score: number | null;
  remarks: string | null;
  student: { id: string; name: string; rollNumber: string };
};
type Assessment = {
  id: string;
  title: string;
  maxScore: number;
  subject: { name: string };
  submissions: Submission[];
};

export function GradeAssessment() {
  const params = useParams();
  const id = params.id as string;

  const [assessment, setAssessment] = useState<Assessment | null>(null);
  const [loading, setLoading] = useState(true);
  const [drafts, setDrafts] = useState<Record<string, { score: string; remarks: string }>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [errorId, setErrorId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch(`/api/assessments/${id}`);
    if (res.ok) {
      const data = await res.json();
      setAssessment(data.assessment);
      const initialDrafts: Record<string, { score: string; remarks: string }> = {};
      for (const s of data.assessment.submissions) {
        initialDrafts[s.id] = { score: s.score?.toString() ?? "", remarks: s.remarks ?? "" };
      }
      setDrafts(initialDrafts);
    }
    setLoading(false);
  }, [id]);

  useEffect(() => { load(); }, [load]);

  async function saveGrade(submissionId: string) {
    const draft = drafts[submissionId];
    if (!draft || draft.score === "") return;
    setSavingId(submissionId);
    setErrorId(null);
    setErrorMessage(null);
    setSavedId(null);

    const res = await fetch(`/api/submissions/${submissionId}/grade`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ score: Number(draft.score), remarks: draft.remarks }),
    });

    setSavingId(null);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setErrorId(submissionId);
      setErrorMessage(typeof data?.error === "string" ? data.error : "Couldn't save.");
      return;
    }
    setSavedId(submissionId);
    load();
  }

  async function markAbsent(submissionId: string) {
    setSavingId(submissionId);
    setErrorId(null);
    setErrorMessage(null);
    setSavedId(null);

    const res = await fetch(`/api/submissions/${submissionId}/grade`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ absent: true }),
    });

    setSavingId(null);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setErrorId(submissionId);
      setErrorMessage(typeof data?.error === "string" ? data.error : "Couldn't save.");
      return;
    }
    setSavedId(submissionId);
    load();
  }

  if (loading) return <p className="text-ink/40">Loading…</p>;
  if (!assessment) return <p className="text-ink/40">Assessment not found.</p>;

  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono text-xs uppercase tracking-widest text-brass">{assessment.subject.name}</p>
        <h1 className="font-display text-2xl text-ink mt-1">{assessment.title}</h1>
        <p className="text-ink/50 text-sm mt-1">Max score: {assessment.maxScore}</p>
      </div>

      <div className="surface-card overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-rule bg-ink/5 text-left">
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Roll #</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Student</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Grade</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Remarks</th>
              <th className="px-5 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {assessment.submissions.map((s) => {
              const isAbsent = s.status === "MISSING";
              return (
                <tr key={s.id} className="border-b border-rule last:border-0">
                  <td className="px-5 py-3 font-mono text-ink/70">{s.student.rollNumber}</td>
                  <td className="px-5 py-3 text-ink">{s.student.name}</td>
                  <td className="px-5 py-3">
                    <input
                      type="number"
                      max={assessment.maxScore}
                      min={0}
                      placeholder={isAbsent ? "A" : undefined}
                      value={drafts[s.id]?.score ?? ""}
                      onChange={(e) =>
                        setDrafts((d) => ({ ...d, [s.id]: { ...d[s.id], score: e.target.value } }))
                      }
                      className="w-20 border-b border-rule bg-transparent py-1 text-ink outline-none focus:border-brass font-mono placeholder:text-ink/30"
                    />
                    <span className="text-ink/40 text-xs ml-1">/{assessment.maxScore}</span>
                  </td>
                  <td className="px-5 py-3">
                    <input
                      value={drafts[s.id]?.remarks ?? ""}
                      onChange={(e) =>
                        setDrafts((d) => ({ ...d, [s.id]: { ...d[s.id], remarks: e.target.value } }))
                      }
                      placeholder="optional"
                      className="w-full border-b border-rule bg-transparent py-1 text-ink outline-none focus:border-brass text-sm"
                    />
                  </td>
                  <td className="px-5 py-3 whitespace-nowrap">
                    <button
                      onClick={() => saveGrade(s.id)}
                      disabled={savingId === s.id}
                      className="text-xs text-brass hover:underline disabled:opacity-30 disabled:no-underline mr-3"
                    >
                      {savingId === s.id ? "Saving…" : "Save"}
                    </button>
                    {!isAbsent && (
                      <button
                        onClick={() => markAbsent(s.id)}
                        disabled={savingId === s.id}
                        className="text-xs text-ink/40 hover:text-red-700 hover:underline disabled:opacity-30"
                      >
                        Mark absent
                      </button>
                    )}
                    {savedId === s.id && (
                      <Check size={14} className="inline ml-1.5 text-sage" />
                    )}
                    {errorId === s.id && errorMessage && (
                      <span className="text-xs text-red-700 ml-1.5">{errorMessage}</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
