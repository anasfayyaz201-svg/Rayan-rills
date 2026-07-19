"use client";

import { useEffect, useState, useCallback } from "react";
import { Plus, X, Phone, Users, UserCheck, Clock } from "lucide-react";
import { StatCard } from "@/components/dashboard/StatCard";

type Inquiry = {
  id: string;
  visitorName: string;
  phone: string;
  email: string | null;
  studentName: string | null;
  studentAge: number | null;
  interestedIn: string | null;
  notes: string | null;
  status: "NEW" | "CONTACTED" | "CONVERTED" | "CLOSED";
  visitDate: string;
};

const STATUS_COLOR: Record<string, string> = {
  NEW: "bg-brass/15 text-brass",
  CONTACTED: "bg-ink/10 text-ink/60",
  CONVERTED: "bg-sage/15 text-sage",
  CLOSED: "bg-ink/5 text-ink/30",
};

export default function InquiriesPage() {
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    visitorName: "",
    phone: "",
    email: "",
    studentName: "",
    studentAge: "",
    interestedIn: "",
    notes: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/inquiries");
    if (res.ok) setInquiries((await res.json()).inquiries);
    setLoading(false);
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const res = await fetch("/api/inquiries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        studentAge: form.studentAge ? Number(form.studentAge) : undefined,
      }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(typeof data.error === "string" ? data.error : "Couldn't log this visit.");
      setSubmitting(false);
      return;
    }
    setForm({ visitorName: "", phone: "", email: "", studentName: "", studentAge: "", interestedIn: "", notes: "" });
    setModalOpen(false);
    setSubmitting(false);
    loadData();
  }

  async function updateStatus(id: string, status: string) {
    await fetch(`/api/inquiries/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    loadData();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl text-ink">Inquiries</h1>
          <p className="text-ink/50 text-sm mt-1">
            {loading ? "Loading…" : `${inquiries.length} walk-in / phone visitors logged`}
          </p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="flex items-center gap-2 btn-primary rounded-md px-4 py-2.5 text-sm font-medium"
        >
          <Plus size={16} /> Log a visit
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          icon={Clock}
          label="New"
          value={inquiries.filter((i) => i.status === "NEW").length}
          accent="brass"
          sub={[{ label: "Awaiting follow-up", value: inquiries.filter((i) => i.status === "NEW").length }]}
        />
        <StatCard
          icon={UserCheck}
          label="Contacted"
          value={inquiries.filter((i) => i.status === "CONTACTED").length}
          accent="ink"
          sub={[{ label: "In progress", value: inquiries.filter((i) => i.status === "CONTACTED").length }]}
        />
        <StatCard
          icon={Users}
          label="Converted"
          value={inquiries.filter((i) => i.status === "CONVERTED").length}
          accent="sage"
          sub={[{ label: "Became students", value: inquiries.filter((i) => i.status === "CONVERTED").length }]}
        />
      </div>

      <div className="surface-card overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-rule bg-ink/5 text-left">
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Visitor</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Contact</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Student</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Interested in</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Visited</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Status</th>
            </tr>
          </thead>
          <tbody>
            {!loading && inquiries.length === 0 && (
              <tr><td colSpan={6} className="px-5 py-10 text-center text-ink/40">No visits logged yet.</td></tr>
            )}
            {inquiries.map((i) => (
              <tr key={i.id} className="border-b border-rule last:border-0 hover:bg-ink/5">
                <td className="px-5 py-3 text-ink">{i.visitorName}</td>
                <td className="px-5 py-3 text-ink/70 text-xs">
                  <div className="flex items-center gap-1">
                    <Phone size={11} className="text-ink/40" /> {i.phone}
                  </div>
                  {i.email && <div className="text-ink/40 mt-0.5">{i.email}</div>}
                </td>
                <td className="px-5 py-3 text-ink/70">
                  {i.studentName ?? "—"} {i.studentAge && <span className="text-ink/40 text-xs">({i.studentAge}y)</span>}
                </td>
                <td className="px-5 py-3 text-ink/70">{i.interestedIn ?? "—"}</td>
                <td className="px-5 py-3 text-ink/50 text-xs font-mono">
                  {new Date(i.visitDate).toLocaleDateString()}
                </td>
                <td className="px-5 py-3">
                  <select
                    value={i.status}
                    onChange={(e) => updateStatus(i.id, e.target.value)}
                    className={`text-xs font-mono px-2 py-1 rounded-sm border-0 outline-none cursor-pointer ${STATUS_COLOR[i.status]}`}
                  >
                    <option value="NEW">NEW</option>
                    <option value="CONTACTED">CONTACTED</option>
                    <option value="CONVERTED">CONVERTED</option>
                    <option value="CLOSED">CLOSED</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm flex items-center justify-center z-20 px-4">
          <div className="surface-card w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-display text-xl text-ink">Log a visit</h2>
              <button onClick={() => setModalOpen(false)} className="text-ink/50 hover:text-ink"><X size={18} /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Visitor name</label>
                <input required value={form.visitorName} onChange={(e) => setForm((f) => ({ ...f, visitorName: e.target.value }))}
                  className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Phone</label>
                  <input required value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                    className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass" />
                </div>
                <div>
                  <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Email (optional)</label>
                  <input type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                    className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Student name</label>
                  <input value={form.studentName} onChange={(e) => setForm((f) => ({ ...f, studentName: e.target.value }))}
                    className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass" />
                </div>
                <div>
                  <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Age</label>
                  <input type="number" value={form.studentAge} onChange={(e) => setForm((f) => ({ ...f, studentAge: e.target.value }))}
                    className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass" />
                </div>
              </div>
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Interested in (class)</label>
                <input value={form.interestedIn} onChange={(e) => setForm((f) => ({ ...f, interestedIn: e.target.value }))}
                  placeholder="e.g. Grade 9" className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass" />
              </div>
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Notes</label>
                <textarea value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                  rows={2} className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass" />
              </div>
              {error && <p className="text-sm text-red-700 border-l-2 border-red-700 pl-3">{error}</p>}
              <button type="submit" disabled={submitting} className="w-full btn-gold rounded-md py-2.5 font-medium disabled:opacity-50">
                {submitting ? "Saving…" : "Log visit"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
