"use client";

import { useEffect, useState, useCallback } from "react";
import { Plus, X } from "lucide-react";
import { PasswordInput } from "@/components/ui/PasswordInput";

type AdminRow = { id: string; name: string; user: { email: string; status: string } };

export default function AdminsPage() {
  const [admins, setAdmins] = useState<AdminRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [forbidden, setForbidden] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/admins");
    if (res.status === 401) {
      setForbidden(true);
      setLoading(false);
      return;
    }
    if (res.ok) setAdmins((await res.json()).admins);
    setLoading(false);
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const res = await fetch("/api/admins", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(typeof data.error === "string" ? data.error : "Couldn't add admin.");
      setSubmitting(false);
      return;
    }
    setForm({ name: "", email: "", password: "" });
    setModalOpen(false);
    setSubmitting(false);
    loadData();
  }

  if (forbidden) {
    return (
      <div className="surface-card p-8 text-center">
        <p className="text-ink/60">Only the Super Admin can manage admin accounts.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl text-ink">Admins</h1>
          <p className="text-ink/50 text-sm mt-1">
            {loading ? "Loading…" : `${admins.length} admin accounts`} · Super Admin only
          </p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="flex items-center gap-2 btn-primary rounded-md px-4 py-2.5 text-sm font-medium"
        >
          <Plus size={16} /> Add admin
        </button>
      </div>

      <div className="surface-card overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-rule bg-ink/5 text-left">
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Name</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Email</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Status</th>
            </tr>
          </thead>
          <tbody>
            {!loading && admins.length === 0 && (
              <tr><td colSpan={3} className="px-5 py-10 text-center text-ink/40">No admins yet.</td></tr>
            )}
            {admins.map((a) => (
              <tr key={a.id} className="border-b border-rule last:border-0 hover:bg-ink/5">
                <td className="px-5 py-3 text-ink">{a.name}</td>
                <td className="px-5 py-3 text-ink/70">{a.user.email}</td>
                <td className="px-5 py-3">
                  <span className="inline-block px-2 py-0.5 rounded-sm bg-sage/10 text-sage text-xs font-mono">
                    {a.user.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm flex items-center justify-center z-20 px-4">
          <div className="surface-card w-full max-w-sm p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-display text-xl text-ink">Add admin</h2>
              <button onClick={() => setModalOpen(false)} className="text-ink/50 hover:text-ink"><X size={18} /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Full name</label>
                <input required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass" />
              </div>
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Email</label>
                <input type="email" required value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass" />
              </div>
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Temporary password</label>
                <PasswordInput
required minLength={8} value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                  className="mt-1.5"
/>
              </div>
              {error && <p className="text-sm text-red-700 border-l-2 border-red-700 pl-3">{error}</p>}
              <button type="submit" disabled={submitting} className="w-full btn-gold rounded-md py-2.5 font-medium disabled:opacity-50">
                {submitting ? "Adding…" : "Add admin"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
