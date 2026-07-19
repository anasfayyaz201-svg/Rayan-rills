"use client";

import { useEffect, useState, useCallback } from "react";
import { X, UserX } from "lucide-react";

type Student = {
  id: string;
  name: string;
  rollNumber: string;
  status: string;
  section: { name: string; class: { name: string } };
};

export default function WithdrawalsPage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [target, setTarget] = useState<Student | null>(null);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/students");
    if (res.ok) setStudents((await res.json()).students);
    setLoading(false);
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  async function handleWithdraw(e: React.FormEvent) {
    e.preventDefault();
    if (!target) return;
    setSubmitting(true);
    setError(null);
    const res = await fetch(`/api/students/${target.id}/withdraw`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(typeof data.error === "string" ? data.error : "Couldn't process withdrawal.");
      setSubmitting(false);
      return;
    }
    setTarget(null);
    setReason("");
    setSubmitting(false);
    loadData();
  }

  const active = students.filter((s) => s.status === "ACTIVE");
  const withdrawn = students.filter((s) => s.status === "ARCHIVED");

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl text-ink">Withdrawal Process</h1>
        <p className="text-ink/50 text-sm mt-1">Withdraw a student and archive their account.</p>
      </div>

      <div className="surface-card overflow-hidden">
        <div className="px-5 py-3 border-b border-rule font-mono text-xs uppercase tracking-widest text-ink/50">
          Active students
        </div>
        <table className="w-full text-sm">
          <tbody>
            {!loading && active.length === 0 && (
              <tr><td className="px-5 py-8 text-center text-ink/40">No active students.</td></tr>
            )}
            {active.map((s) => (
              <tr key={s.id} className="border-b border-rule last:border-0 hover:bg-ink/5">
                <td className="px-5 py-3 font-mono text-ink/70">{s.rollNumber}</td>
                <td className="px-5 py-3 text-ink">{s.name}</td>
                <td className="px-5 py-3 text-ink/70">{s.section.class.name} · {s.section.name}</td>
                <td className="px-5 py-3 text-right">
                  <button onClick={() => setTarget(s)} className="flex items-center gap-1 text-xs text-red-700 hover:underline ml-auto">
                    <UserX size={13} /> Withdraw
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {withdrawn.length > 0 && (
        <div className="surface-card overflow-hidden">
          <div className="px-5 py-3 border-b border-rule font-mono text-xs uppercase tracking-widest text-ink/50">
            Withdrawn
          </div>
          <table className="w-full text-sm">
            <tbody>
              {withdrawn.map((s) => (
                <tr key={s.id} className="border-b border-rule last:border-0 opacity-60">
                  <td className="px-5 py-3 font-mono text-ink/70">{s.rollNumber}</td>
                  <td className="px-5 py-3 text-ink">{s.name}</td>
                  <td className="px-5 py-3 text-ink/70">{s.section.class.name} · {s.section.name}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {target && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm flex items-center justify-center z-20 px-4">
          <div className="surface-card w-full max-w-sm p-6">
            <div className="flex items-center justify-between mb-2">
              <h2 className="font-display text-xl text-ink">Withdraw {target.name}</h2>
              <button onClick={() => setTarget(null)} className="text-ink/50 hover:text-ink"><X size={18} /></button>
            </div>
            <p className="text-sm text-ink/50 mb-6">This archives their account and removes portal access.</p>
            <form onSubmit={handleWithdraw} className="space-y-4">
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Reason</label>
                <textarea required value={reason} onChange={(e) => setReason(e.target.value)} rows={3}
                  className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass" />
              </div>
              {error && <p className="text-sm text-red-700 border-l-2 border-red-700 pl-3">{error}</p>}
              <button type="submit" disabled={submitting} className="w-full rounded-sm bg-red-700 py-2.5 text-paper font-medium hover:bg-red-800 disabled:opacity-50">
                {submitting ? "Processing…" : "Confirm withdrawal"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
