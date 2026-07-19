"use client";

import { useEffect, useState, useCallback } from "react";
import { Plus, X, Wallet, Printer, Zap } from "lucide-react";
import { FeeVoucherDocument } from "@/components/fees/FeeVoucherDocument";

type Section = { name: string; class: { name: string } };
type Student = { id: string; name: string; rollNumber: string; section?: Section; user: { status: string } };
type FeeStructure = { id: string; className: string; amount: number; frequency: string; category: string };
type Voucher = {
  id: string;
  voucherNumber: number;
  amountDue: number;
  amountPaid: number;
  status: string;
  dueDate: string;
  period: string | null;
  student: Student;
  feeStructure: FeeStructure;
};

const STATUS_COLOR: Record<string, string> = {
  UNPAID: "bg-ink/10 text-ink/60",
  PARTIALLY_PAID: "bg-brass/15 text-brass",
  PAID: "bg-sage/15 text-sage",
  OVERDUE: "bg-red-100 text-red-700",
  CANCELLED: "bg-ink/5 text-ink/30",
};

export default function FeesPage() {
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [structures, setStructures] = useState<FeeStructure[]>([]);
  const [classNames, setClassNames] = useState<string[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [structModalOpen, setStructModalOpen] = useState(false);
  const [showStructures, setShowStructures] = useState(false);
  const [deleteStructError, setDeleteStructError] = useState<string | null>(null);
  const [voucherModalOpen, setVoucherModalOpen] = useState(false);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [printGroup, setPrintGroup] = useState<Voucher[] | null>(null);
  const [payTarget, setPayTarget] = useState<Voucher | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sessionLabel, setSessionLabel] = useState("");
  const [schoolSettings, setSchoolSettings] = useState<{
    schoolName: string; address: string | null; phone: string | null;
    bankName: string | null; bankAccountTitle: string | null; bankAccountNumber: string | null;
  } | null>(null);

  const [structForm, setStructForm] = useState({ className: "", amount: "", frequency: "Monthly", category: "Tuition" });
  const [voucherForm, setVoucherForm] = useState({ studentId: "", feeStructureId: "", dueDate: "" });
  const [payForm, setPayForm] = useState({ amount: "", method: "Cash", transactionRef: "" });
  const [bulkForm, setBulkForm] = useState({ dueDate: "" });
  const [bulkResult, setBulkResult] = useState<{ generated: number; skipped: number; studentsProcessed: number; classesTouched: string[] } | null>(null);
  const [bulkError, setBulkError] = useState<string | null>(null);
  const [bulkSubmitting, setBulkSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    const [vRes, stRes, sRes, cRes] = await Promise.all([
      fetch("/api/fees/vouchers"),
      fetch("/api/fees/structures"),
      fetch("/api/students"),
      fetch("/api/classes"),
    ]);
    if (vRes.ok) setVouchers((await vRes.json()).vouchers);
    if (stRes.ok) setStructures((await stRes.json()).structures);
    if (sRes.ok) setStudents((await sRes.json()).students);
    if (cRes.ok) setClassNames((await cRes.json()).classes.map((c: { name: string }) => c.name));
    setLoading(false);
  }, []);

  useEffect(() => { loadData(); }, [loadData]);
  useEffect(() => {
    fetch("/api/sessions").then((r) => r.json()).then((d) => setSessionLabel(d.current?.label ?? ""));
    fetch("/api/settings/school").then((r) => r.json()).then((d) => setSchoolSettings(d.settings));
  }, []);

  async function handleCreateStructure(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const res = await fetch("/api/fees/structures", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...structForm, amount: Number(structForm.amount) }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(typeof data.error === "string" ? data.error : "Couldn't add fee structure.");
      setSubmitting(false);
      return;
    }
    setStructForm({ className: "", amount: "", frequency: "Monthly", category: "Tuition" });
    setStructModalOpen(false);
    setSubmitting(false);
    loadData();
  }

  async function handleDeleteStructure(id: string) {
    setDeleteStructError(null);
    const res = await fetch(`/api/fees/structures/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setDeleteStructError(typeof data?.error === "string" ? data.error : "Couldn't delete fee structure.");
      return;
    }
    loadData();
  }

  async function handleCreateVoucher(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const res = await fetch("/api/fees/vouchers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(voucherForm),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(typeof data.error === "string" ? data.error : "Couldn't generate voucher.");
      setSubmitting(false);
      return;
    }
    setVoucherForm({ studentId: "", feeStructureId: "", dueDate: "" });
    setVoucherModalOpen(false);
    setSubmitting(false);
    loadData();
  }

  async function handlePay(e: React.FormEvent) {
    e.preventDefault();
    if (!payTarget) return;
    setError(null);
    setSubmitting(true);
    const res = await fetch(`/api/fees/vouchers/${payTarget.id}/pay`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payForm, amount: Number(payForm.amount) }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(typeof data.error === "string" ? data.error : "Couldn't record payment.");
      setSubmitting(false);
      return;
    }
    setPayForm({ amount: "", method: "Cash", transactionRef: "" });
    setPayTarget(null);
    setSubmitting(false);
    loadData();
  }

  async function handleBulkGenerate(e: React.FormEvent) {
    e.preventDefault();
    setBulkError(null);
    setBulkResult(null);
    setBulkSubmitting(true);
    const res = await fetch("/api/fees/bulk-generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(bulkForm),
    });
    setBulkSubmitting(false);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setBulkError(typeof data?.error === "string" ? data.error : "Couldn't generate fees.");
      return;
    }
    const data = await res.json();
    setBulkResult(data);
    loadData();
  }

  function openPrintGroup(voucher: Voucher) {
    const group = vouchers.filter(
      (v) => v.student.id === voucher.student.id && (v.period ?? "one-time") === (voucher.period ?? "one-time")
    );
    setPrintGroup(group);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl text-ink">Fee Vouchers</h1>
          <p className="text-ink/50 text-sm mt-1">{loading ? "Loading…" : `${vouchers.length} vouchers issued`}</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setShowStructures((v) => !v)} className="flex items-center gap-2 rounded-md border border-ink/20 px-4 py-2.5 text-ink text-sm font-medium hover:border-ink/40">
            {showStructures ? "Hide" : "Manage"} structures
          </button>
          <button onClick={() => setStructModalOpen(true)} className="flex items-center gap-2 rounded-md border border-ink/20 px-4 py-2.5 text-ink text-sm font-medium hover:border-ink/40">
            <Plus size={16} /> Fee structure
          </button>
          <button onClick={() => { setBulkModalOpen(true); setBulkResult(null); setBulkError(null); }} className="flex items-center gap-2 rounded-md border border-brass text-brass px-4 py-2.5 text-sm font-medium hover:bg-brass/10">
            <Zap size={16} /> Generate monthly fees
          </button>
          <button onClick={() => setVoucherModalOpen(true)} className="flex items-center gap-2 btn-primary rounded-md px-4 py-2.5 text-sm font-medium">
            <Plus size={16} /> Generate voucher
          </button>
        </div>
      </div>

      {deleteStructError && (
        <p className="text-sm text-red-700 border-l-2 border-red-700 pl-3 bg-red-50 py-2">{deleteStructError}</p>
      )}

      {showStructures && (
        <div className="surface-card overflow-hidden">
          <div className="px-5 py-3 border-b border-rule bg-ink/[0.02]">
            <p className="font-mono text-xs uppercase tracking-widest text-ink/50">Fee Structures</p>
            <p className="text-xs text-ink/40 mt-0.5">
              If a class+category shows up more than once here, that&apos;s a duplicate — delete the extra one(s), keeping only one. Each duplicate independently generates its own voucher for every student, which is why you may be seeing repeated vouchers.
            </p>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-rule bg-ink/5 text-left">
                <th className="px-5 py-2.5 font-mono text-xs uppercase tracking-widest text-ink/50">Class</th>
                <th className="px-5 py-2.5 font-mono text-xs uppercase tracking-widest text-ink/50">Category</th>
                <th className="px-5 py-2.5 font-mono text-xs uppercase tracking-widest text-ink/50">Amount</th>
                <th className="px-5 py-2.5 font-mono text-xs uppercase tracking-widest text-ink/50">Frequency</th>
                <th className="px-5 py-2.5"></th>
              </tr>
            </thead>
            <tbody>
              {structures.length === 0 && (
                <tr><td colSpan={5} className="px-5 py-8 text-center text-ink/40">No fee structures yet.</td></tr>
              )}
              {structures.map((s) => {
                const isDuplicate = structures.filter((o) => o.className === s.className && o.category === s.category).length > 1;
                return (
                  <tr key={s.id} className={`border-b border-rule last:border-0 ${isDuplicate ? "bg-red-50" : ""}`}>
                    <td className="px-5 py-2.5 text-ink">Grade {s.className}</td>
                    <td className="px-5 py-2.5 text-ink/70">
                      {s.category} {isDuplicate && <span className="text-red-700 text-xs ml-1">(duplicate)</span>}
                    </td>
                    <td className="px-5 py-2.5 font-mono text-ink/70">{s.amount}</td>
                    <td className="px-5 py-2.5 text-ink/70">{s.frequency}</td>
                    <td className="px-5 py-2.5 text-right">
                      <button onClick={() => handleDeleteStructure(s.id)} className="text-xs text-ink/40 hover:text-red-700 hover:underline">
                        Delete
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="surface-card overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-rule bg-ink/5 text-left">
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Student</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Category</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Period</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Due</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Paid</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Due date</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Status</th>
              <th className="px-5 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {!loading && vouchers.length === 0 && (
              <tr><td colSpan={8} className="px-5 py-10 text-center text-ink/40">No vouchers yet.</td></tr>
            )}
            {vouchers.map((v) => (
              <tr key={v.id} className="border-b border-rule last:border-0 hover:bg-ink/5">
                <td className="px-5 py-3 text-ink">{v.student.name} <span className="text-ink/40 font-mono text-xs">#{v.student.rollNumber}</span></td>
                <td className="px-5 py-3 text-ink/70">{v.feeStructure.category}</td>
                <td className="px-5 py-3 text-ink/50 text-xs">{v.period ?? "—"}</td>
                <td className="px-5 py-3 font-mono text-ink/70">{v.amountDue}</td>
                <td className="px-5 py-3 font-mono text-ink/70">{v.amountPaid}</td>
                <td className="px-5 py-3 text-ink/70 text-xs">{new Date(v.dueDate).toLocaleDateString()}</td>
                <td className="px-5 py-3">
                  <span className={`text-xs font-mono px-2 py-0.5 rounded-sm ${STATUS_COLOR[v.status]}`}>{v.status}</span>
                </td>
                <td className="px-5 py-3 whitespace-nowrap">
                  <button onClick={() => openPrintGroup(v)} className="flex items-center gap-1 text-xs text-ink/50 hover:text-ink hover:underline mr-3 inline-flex">
                    <Printer size={12} /> Voucher
                  </button>
                  {v.status !== "PAID" && v.status !== "CANCELLED" && (
                    <button
                      onClick={() => { setPayTarget(v); setPayForm({ amount: (v.amountDue - v.amountPaid).toString(), method: "Cash", transactionRef: "" }); }}
                      className="flex items-center gap-1 text-xs text-brass hover:underline inline-flex"
                    >
                      <Wallet size={12} /> Record payment
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {structModalOpen && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm flex items-center justify-center z-20 px-4">
          <div className="surface-card w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-display text-xl text-ink">New fee structure</h2>
              <button onClick={() => setStructModalOpen(false)} className="text-ink/50 hover:text-ink"><X size={18} /></button>
            </div>
            <form onSubmit={handleCreateStructure} className="space-y-4">
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Class</label>
                <select required value={structForm.className} onChange={(e) => setStructForm((f) => ({ ...f, className: e.target.value }))}
                  className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass">
                  <option value="">Select…</option>
                  {classNames.map((name) => <option key={name} value={name}>Grade {name}</option>)}
                </select>
                <p className="text-xs text-ink/40 mt-1">Picked from your real class list — this guarantees fees actually match up when a student is added.</p>
                {classNames.length === 0 && (
                  <p className="text-xs text-red-700 mt-1">No classes exist yet — add one under Classes &amp; Sections first.</p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Amount</label>
                  <input type="number" required value={structForm.amount} onChange={(e) => setStructForm((f) => ({ ...f, amount: e.target.value }))}
                    className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass" />
                </div>
                <div>
                  <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Frequency</label>
                  <select value={structForm.frequency} onChange={(e) => setStructForm((f) => ({ ...f, frequency: e.target.value }))}
                    className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass">
                    <option>Monthly</option>
                    <option>Annual</option>
                    <option>One-time</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Category</label>
                <select value={structForm.category} onChange={(e) => setStructForm((f) => ({ ...f, category: e.target.value }))}
                  className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass">
                  <option>Tuition</option>
                  <option>Transport</option>
                  <option>Admission</option>
                </select>
              </div>
              {error && <p className="text-sm text-red-700 border-l-2 border-red-700 pl-3">{error}</p>}
              <button type="submit" disabled={submitting} className="w-full btn-gold rounded-md py-2.5 font-medium disabled:opacity-50">
                {submitting ? "Saving…" : "Add fee structure"}
              </button>
            </form>
          </div>
        </div>
      )}

      {voucherModalOpen && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm flex items-center justify-center z-20 px-4">
          <div className="surface-card w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-display text-xl text-ink">Generate voucher</h2>
              <button onClick={() => setVoucherModalOpen(false)} className="text-ink/50 hover:text-ink"><X size={18} /></button>
            </div>
            <form onSubmit={handleCreateVoucher} className="space-y-4">
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Student</label>
                <select required value={voucherForm.studentId} onChange={(e) => setVoucherForm((f) => ({ ...f, studentId: e.target.value }))}
                  className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass">
                  <option value="">Select…</option>
                  {students.filter((s) => s.user.status === "ACTIVE").map((s) => <option key={s.id} value={s.id}>{s.name} · #{s.rollNumber}</option>)}
                </select>
              </div>
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Fee structure</label>
                <select required value={voucherForm.feeStructureId} onChange={(e) => setVoucherForm((f) => ({ ...f, feeStructureId: e.target.value }))}
                  className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass">
                  <option value="">Select…</option>
                  {structures.map((s) => <option key={s.id} value={s.id}>Grade {s.className} · {s.category} · {s.amount}</option>)}
                </select>
                {structures.length === 0 && <p className="text-xs text-ink/40 mt-1">Add a fee structure first.</p>}
              </div>
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Due date</label>
                <input type="date" required value={voucherForm.dueDate} onChange={(e) => setVoucherForm((f) => ({ ...f, dueDate: e.target.value }))}
                  className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass" />
              </div>
              {error && <p className="text-sm text-red-700 border-l-2 border-red-700 pl-3">{error}</p>}
              <button type="submit" disabled={submitting} className="w-full btn-gold rounded-md py-2.5 font-medium disabled:opacity-50">
                {submitting ? "Generating…" : "Generate voucher"}
              </button>
            </form>
          </div>
        </div>
      )}

      {bulkModalOpen && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm flex items-center justify-center z-20 px-4">
          <div className="surface-card w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-1">
              <h2 className="font-display text-xl text-ink">Generate monthly fees</h2>
              <button onClick={() => setBulkModalOpen(false)} className="text-ink/50 hover:text-ink"><X size={18} /></button>
            </div>
            <p className="text-sm text-ink/50 mb-5">
              Creates one voucher for every active student, using each class&apos;s own fee structure. Safe to click each month — students already billed for that month are automatically skipped.
            </p>

            {bulkResult ? (
              <div className="space-y-4">
                <div className="bg-sage/10 border border-sage/30 rounded-md p-4 text-sm">
                  <p className="text-sage font-medium">Generated {bulkResult.generated} new vouchers for {bulkResult.studentsProcessed} students.</p>
                  {bulkResult.skipped > 0 && (
                    <p className="text-ink/50 text-xs mt-1">{bulkResult.skipped} vouchers already existed for this period and were skipped.</p>
                  )}
                  {bulkResult.classesTouched.length > 0 && (
                    <p className="text-ink/50 text-xs mt-1">Classes billed: {bulkResult.classesTouched.join(", ")}</p>
                  )}
                </div>
                <button onClick={() => setBulkModalOpen(false)} className="w-full rounded-md bg-ink py-2.5 text-paper font-medium hover:bg-ink/90">
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleBulkGenerate} className="space-y-4">
                <div>
                  <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Due date for this billing period</label>
                  <input type="date" required value={bulkForm.dueDate} onChange={(e) => setBulkForm({ dueDate: e.target.value })}
                    className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass" />
                  <p className="text-xs text-ink/40 mt-1">The month/year of this date becomes the billing period (e.g. picking any date in August 2026 bills &ldquo;August 2026&rdquo;).</p>
                </div>
                {bulkError && <p className="text-sm text-red-700 border-l-2 border-red-700 pl-3">{bulkError}</p>}
                <button type="submit" disabled={bulkSubmitting} className="w-full flex items-center justify-center gap-2 btn-gold rounded-md py-2.5 font-medium disabled:opacity-50">
                  <Zap size={15} /> {bulkSubmitting ? "Generating…" : "Generate for all classes"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {payTarget && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm flex items-center justify-center z-20 px-4">
          <div className="surface-card w-full max-w-sm p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-display text-xl text-ink">Record payment</h2>
              <button onClick={() => setPayTarget(null)} className="text-ink/50 hover:text-ink"><X size={18} /></button>
            </div>
            <p className="text-sm text-ink/50 mb-4">{payTarget.student.name} · Remaining: {payTarget.amountDue - payTarget.amountPaid}</p>
            <form onSubmit={handlePay} className="space-y-4">
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Amount</label>
                <input type="number" required value={payForm.amount} onChange={(e) => setPayForm((f) => ({ ...f, amount: e.target.value }))}
                  className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass" />
              </div>
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Method</label>
                <select value={payForm.method} onChange={(e) => setPayForm((f) => ({ ...f, method: e.target.value }))}
                  className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass">
                  <option>Cash</option>
                  <option>Card</option>
                  <option>Bank Transfer</option>
                </select>
              </div>
              {error && <p className="text-sm text-red-700 border-l-2 border-red-700 pl-3">{error}</p>}
              <button type="submit" disabled={submitting} className="w-full rounded-md bg-sage py-2.5 text-paper font-medium hover:bg-sage/90 disabled:opacity-50">
                {submitting ? "Recording…" : "Record payment"}
              </button>
            </form>
          </div>
        </div>
      )}

      {printGroup && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm flex items-center justify-center z-20 px-4 py-8 overflow-y-auto">
          <div className="max-w-6xl w-full">
            <div className="flex justify-end gap-2 mb-3 print:hidden">
              <button onClick={() => window.print()} className="flex items-center gap-2 rounded-md bg-ink px-4 py-2.5 text-paper text-sm font-medium hover:bg-ink/90">
                <Printer size={15} /> Print
              </button>
              <button onClick={() => setPrintGroup(null)} className="rounded-md border border-paper/40 px-4 py-2.5 text-paper text-sm hover:bg-paper/10">
                Close
              </button>
            </div>
            {schoolSettings && (
              <FeeVoucherDocument
                school={schoolSettings}
                voucherNumber={printGroup[0].voucherNumber}
                sessionLabel={sessionLabel}
                studentName={printGroup[0].student.name}
                rollNumber={printGroup[0].student.rollNumber}
                className={printGroup[0].student.section?.class.name ?? ""}
                sectionName={printGroup[0].student.section?.name ?? ""}
                period={printGroup[0].period ?? "One-time"}
                dueDate={printGroup[0].dueDate}
                lineItems={printGroup.map((v) => ({
                  id: v.id,
                  category: v.feeStructure.category,
                  amountDue: v.amountDue,
                  amountPaid: v.amountPaid,
                  status: v.status,
                }))}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
