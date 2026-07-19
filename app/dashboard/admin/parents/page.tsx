"use client";

import { useEffect, useState, useCallback } from "react";
import { Plus, X, Trash2, Users, Baby } from "lucide-react";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { StatCard } from "@/components/dashboard/StatCard";

type Student = { id: string; name: string; rollNumber: string };
type ParentRow = {
  id: string;
  name: string;
  phone: string | null;
  user: { email: string; status: string };
  studentLinks: { relation: string; student: Student }[];
};

export default function ParentsPage() {
  const [parents, setParents] = useState<ParentRow[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "" });
  const [links, setLinks] = useState<{ studentId: string; relation: string }[]>([{ studentId: "", relation: "Father" }]);

  const loadData = useCallback(async () => {
    setLoading(true);
    const [pRes, sRes] = await Promise.all([fetch("/api/parents"), fetch("/api/students")]);
    if (pRes.ok) setParents((await pRes.json()).parents);
    if (sRes.ok) setStudents((await sRes.json()).students);
    setLoading(false);
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  function addLinkRow() {
    setLinks((l) => [...l, { studentId: "", relation: "Mother" }]);
  }
  function updateLink(i: number, field: "studentId" | "relation", value: string) {
    setLinks((l) => l.map((row, idx) => (idx === i ? { ...row, [field]: value } : row)));
  }
  function removeLink(i: number) {
    setLinks((l) => l.filter((_, idx) => idx !== i));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const validLinks = links.filter((l) => l.studentId);
    const res = await fetch("/api/parents", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, studentLinks: validLinks }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(typeof data.error === "string" ? data.error : "Couldn't add parent.");
      setSubmitting(false);
      return;
    }
    setForm({ name: "", email: "", phone: "", password: "" });
    setLinks([{ studentId: "", relation: "Father" }]);
    setModalOpen(false);
    setSubmitting(false);
    loadData();
  }

  async function handleStatusChange(parentId: string, status: string) {
    setStatusError(null);
    setParents((prev) => prev.map((p) => (p.id === parentId ? { ...p, user: { ...p.user, status } } : p)));
    const res = await fetch(`/api/parents/${parentId}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) {
      setStatusError("Couldn't update status. Reloading current state.");
      loadData();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl text-ink">Parents</h1>
          <p className="text-ink/50 text-sm mt-1">
            {loading ? "Loading…" : `${parents.length} parent accounts · linking siblings together`}
          </p>
        </div>
        <button onClick={() => setModalOpen(true)} className="flex items-center gap-2 btn-primary rounded-md px-4 py-2.5 text-sm font-medium">
          <Plus size={16} /> Add parent
        </button>
      </div>

      {statusError && (
        <p className="text-sm text-red-700 border-l-2 border-red-700 pl-3 bg-red-50 py-2">{statusError}</p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <StatCard
          icon={Users}
          label="Parent accounts"
          value={parents.length}
          accent="ink"
          sub={[{ label: "Total", value: parents.length }]}
        />
        <StatCard
          icon={Baby}
          label="Children linked"
          value={parents.reduce((sum, p) => sum + p.studentLinks.length, 0)}
          accent="sage"
          sub={[{ label: "Across all parents", value: parents.reduce((sum, p) => sum + p.studentLinks.length, 0) }]}
        />
      </div>

      <div className="surface-card overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-rule bg-ink/5 text-left">
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Name</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Email</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Phone</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Children linked</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Status</th>
            </tr>
          </thead>
          <tbody>
            {!loading && parents.length === 0 && (
              <tr><td colSpan={5} className="px-5 py-10 text-center text-ink/40">No parent accounts yet.</td></tr>
            )}
            {parents.map((p) => (
              <tr key={p.id} className="border-b border-rule last:border-0 hover:bg-ink/5">
                <td className="px-5 py-3 text-ink">{p.name}</td>
                <td className="px-5 py-3 text-ink/70">{p.user.email}</td>
                <td className="px-5 py-3 text-ink/70 text-xs">{p.phone ?? "—"}</td>
                <td className="px-5 py-3 text-ink/70">
                  {p.studentLinks.length === 0
                    ? "—"
                    : p.studentLinks.map((l) => `${l.student.name} (${l.relation})`).join(", ")}
                </td>
                <td className="px-5 py-3">
                  <select
                    value={p.user.status}
                    onChange={(e) => handleStatusChange(p.id, e.target.value)}
                    className={`text-xs font-mono px-2 py-1 rounded-sm border-0 outline-none cursor-pointer ${
                      p.user.status === "ACTIVE" ? "bg-sage/10 text-sage" :
                      p.user.status === "SUSPENDED" ? "bg-red-100 text-red-700" :
                      "bg-ink/5 text-ink/40"
                    }`}
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="SUSPENDED">SUSPENDED</option>
                    <option value="ARCHIVED">ARCHIVED</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm flex items-center justify-center z-20 px-4 py-8 overflow-y-auto">
          <div className="surface-card w-full max-w-lg p-6 my-auto">
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-display text-xl text-ink">Add parent</h2>
              <button onClick={() => setModalOpen(false)} className="text-ink/50 hover:text-ink"><X size={18} /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Full name</label>
                <input required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Email</label>
                  <input type="email" required value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                    className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass" />
                </div>
                <div>
                  <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Contact number</label>
                  <input value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                    placeholder="e.g. +92 300 1234567"
                    className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass" />
                </div>
              </div>
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Temporary password</label>
                <PasswordInput
required minLength={8} value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                  className="mt-1.5"
/>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="font-mono text-xs uppercase tracking-widest text-ink/50">
                    Linked children (add all siblings here)
                  </label>
                  <button type="button" onClick={addLinkRow} className="text-xs text-brass hover:underline">+ Add child</button>
                </div>
                <div className="space-y-2">
                  {links.map((row, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <select value={row.studentId} onChange={(e) => updateLink(i, "studentId", e.target.value)}
                        className="flex-1 border-b border-rule bg-transparent py-1.5 text-sm text-ink outline-none focus:border-brass">
                        <option value="">Student…</option>
                        {students.map((s) => <option key={s.id} value={s.id}>{s.name} · #{s.rollNumber}</option>)}
                      </select>
                      <select value={row.relation} onChange={(e) => updateLink(i, "relation", e.target.value)}
                        className="w-32 border-b border-rule bg-transparent py-1.5 text-sm text-ink outline-none focus:border-brass">
                        <option>Father</option>
                        <option>Mother</option>
                        <option>Guardian</option>
                      </select>
                      {links.length > 1 && (
                        <button type="button" onClick={() => removeLink(i)} className="text-ink/40 hover:text-red-700">
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {error && <p className="text-sm text-red-700 border-l-2 border-red-700 pl-3">{error}</p>}
              <button type="submit" disabled={submitting} className="w-full btn-gold rounded-md py-2.5 font-medium disabled:opacity-50">
                {submitting ? "Adding…" : "Add parent"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
