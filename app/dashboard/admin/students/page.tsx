"use client";

import { useEffect, useState, useCallback } from "react";
import { Plus, X, KeyRound, Users, UserCheck, Heart } from "lucide-react";
import { SiblingSearchPicker } from "@/components/students/SiblingSearchPicker";
import { StatCard } from "@/components/dashboard/StatCard";
import { PasswordInput } from "@/components/ui/PasswordInput";

type Section = { id: string; name: string; class: { name: string } };
type Sibling = { id: string; name: string; rollNumber: string };
type StudentRow = {
  id: string;
  name: string;
  rollNumber: string;
  gender: string | null;
  guardianName: string | null;
  guardianPhone: string | null;
  section: Section;
  user: { email: string; status: string };
  siblings: Sibling[];
};

export default function StudentsPage() {
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<StudentRow | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetSuccess, setResetSuccess] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [addSuccessMessage, setAddSuccessMessage] = useState<string | null>(null);

  const [siblingStudentId, setSiblingStudentId] = useState("");

  const [form, setForm] = useState({
    name: "",
    email: "",
    rollNumber: "",
    gender: "",
    sectionId: "",
    password: "",
    guardianName: "",
    guardianPhone: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    const [studentsRes, sectionsRes] = await Promise.all([
      fetch("/api/students"),
      fetch("/api/sections"),
    ]);
    if (studentsRes.ok) {
      const data = await studentsRes.json();
      setStudents(data.students);
    }
    if (sectionsRes.ok) {
      const data = await sectionsRes.json();
      setSections(data.sections);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function handleSiblingSelect(studentId: string) {
    setSiblingStudentId(studentId);
    if (!studentId) return;
    const sibling = students.find((s) => s.id === studentId);
    if (sibling) {
      setForm((f) => ({
        ...f,
        guardianName: sibling.guardianName ?? f.guardianName,
        guardianPhone: sibling.guardianPhone ?? f.guardianPhone,
      }));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    const res = await fetch("/api/students", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        gender: form.gender || undefined,
      }),
    });

    if (!res.ok) {
      const data = await res.json();
      setError(
        typeof data.error === "string"
          ? data.error
          : "Couldn't add student. Check the details and try again."
      );
      setSubmitting(false);
      return;
    }

    const data = await res.json();
    setForm({ name: "", email: "", rollNumber: "", gender: "", sectionId: "", password: "", guardianName: "", guardianPhone: "" });
    setSiblingStudentId("");
    setModalOpen(false);
    setSubmitting(false);
    setAddSuccessMessage(
      data.feesGenerated > 0
        ? `Added. ${data.feesGenerated} fee voucher${data.feesGenerated > 1 ? "s" : ""} generated automatically.`
        : `Added — but no fees were generated: ${data.feeGenerationSkippedReason}`
    );
    loadData();
  }

  async function handleStatusChange(studentId: string, status: string) {
    setStatusError(null);
    setStudents((prev) => prev.map((s) => (s.id === studentId ? { ...s, user: { ...s.user, status } } : s)));
    const res = await fetch(`/api/students/${studentId}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) {
      setStatusError("Couldn't update status. Reloading current state.");
      loadData();
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!resetTarget) return;
    setResetError(null);
    setResetting(true);
    const res = await fetch(`/api/students/${resetTarget.id}/password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: newPassword }),
    });
    setResetting(false);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setResetError(typeof data?.error === "string" ? data.error : "Couldn't reset password.");
      return;
    }
    setResetSuccess(true);
    setNewPassword("");
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl text-ink">Students</h1>
          <p className="text-ink/50 text-sm mt-1">
            {loading ? "Loading…" : `${students.length} students enrolled`}
          </p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="flex items-center gap-2 btn-primary rounded-md px-4 py-2.5 text-sm font-medium"
        >
          <Plus size={16} /> Add student
        </button>
      </div>

      {statusError && (
        <p className="text-sm text-red-700 border-l-2 border-red-700 pl-3 bg-red-50 py-2">{statusError}</p>
      )}

      {addSuccessMessage && (
        <p className={`text-sm border-l-2 pl-3 py-2 flex items-center justify-between ${
          addSuccessMessage.includes("no fees were generated")
            ? "text-brass border-brass bg-brass/10"
            : "text-sage border-sage bg-sage/10"
        }`}>
          {addSuccessMessage}
          <button onClick={() => setAddSuccessMessage(null)} className="text-xs underline ml-3 shrink-0">Dismiss</button>
        </p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          icon={Users}
          label="Students"
          value={students.length}
          accent="ink"
          sub={[{ label: "Total enrolled", value: students.length }]}
        />
        <StatCard
          icon={UserCheck}
          label="Active"
          value={students.filter((s) => s.user.status === "ACTIVE").length}
          accent="sage"
          sub={[{ label: "Currently active", value: students.filter((s) => s.user.status === "ACTIVE").length }]}
        />
        <StatCard
          icon={Heart}
          label="With siblings"
          value={students.filter((s) => s.siblings.length > 0).length}
          accent="brass"
          sub={[{ label: "Linked to a sibling", value: students.filter((s) => s.siblings.length > 0).length }]}
        />
      </div>

      <div className="surface-card overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-rule bg-ink/5 text-left">
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Roll #</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Name</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Class</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Guardian</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Siblings</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Status</th>
              <th className="px-5 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {!loading && students.length === 0 && (
              <tr>
                <td colSpan={7} className="px-5 py-10 text-center text-ink/40">
                  No students yet. Add your first student to get started.
                </td>
              </tr>
            )}
            {students.map((s) => (
              <tr key={s.id} className="border-b border-rule last:border-0 hover:bg-ink/5">
                <td className="px-5 py-3 font-mono text-ink/70">{s.rollNumber}</td>
                <td className="px-5 py-3 text-ink">{s.name}</td>
                <td className="px-5 py-3 text-ink/70">
                  {s.section.class.name} · {s.section.name}
                </td>
                <td className="px-5 py-3 text-ink/70 text-xs">
                  {s.guardianName ? (
                    <>
                      {s.guardianName}
                      {s.guardianPhone && <div className="text-ink/40">{s.guardianPhone}</div>}
                    </>
                  ) : (
                    <span className="text-ink/30">—</span>
                  )}
                </td>
                <td className="px-5 py-3 text-ink/70 text-xs">
                  {s.siblings.length === 0 ? (
                    <span className="text-ink/30">—</span>
                  ) : (
                    s.siblings.map((sib) => `${sib.name} (#${sib.rollNumber})`).join(", ")
                  )}
                </td>
                <td className="px-5 py-3">
                  <select
                    value={s.user.status}
                    onChange={(e) => handleStatusChange(s.id, e.target.value)}
                    className={`text-xs font-mono px-2 py-1 rounded-sm border-0 outline-none cursor-pointer ${
                      s.user.status === "ACTIVE" ? "bg-sage/10 text-sage" :
                      s.user.status === "SUSPENDED" ? "bg-red-100 text-red-700" :
                      "bg-ink/5 text-ink/40"
                    }`}
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="SUSPENDED">SUSPENDED</option>
                    <option value="ARCHIVED">ARCHIVED</option>
                  </select>
                </td>
                <td className="px-5 py-3 text-right">
                  <button
                    onClick={() => { setResetTarget(s); setResetError(null); setResetSuccess(false); setNewPassword(""); }}
                    className="flex items-center gap-1 text-xs text-brass hover:underline ml-auto"
                  >
                    <KeyRound size={12} /> Reset password
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm flex items-center justify-center z-20 px-4 py-8 overflow-y-auto">
          <div className="surface-card w-full max-w-md p-6 my-auto">
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-display text-xl text-ink">Add student</h2>
              <button onClick={() => { setModalOpen(false); setSiblingStudentId(""); }} className="text-ink/50 hover:text-ink">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Full name</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass"
                />
              </div>
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Email</label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Roll number</label>
                  <input
                    required
                    value={form.rollNumber}
                    onChange={(e) => setForm((f) => ({ ...f, rollNumber: e.target.value }))}
                    className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass"
                  />
                </div>
                <div>
                  <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Gender</label>
                  <select
                    value={form.gender}
                    onChange={(e) => setForm((f) => ({ ...f, gender: e.target.value }))}
                    className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass"
                  >
                    <option value="">—</option>
                    <option value="MALE">Male</option>
                    <option value="FEMALE">Female</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Class / Section</label>
                <select
                  required
                  value={form.sectionId}
                  onChange={(e) => setForm((f) => ({ ...f, sectionId: e.target.value }))}
                  className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass"
                >
                  <option value="">Select…</option>
                  {sections.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.class.name} · {s.name}
                    </option>
                  ))}
                </select>
                {sections.length === 0 && (
                  <p className="text-xs text-ink/40 mt-1">
                    No classes set up yet — create a class/section first.
                  </p>
                )}
              </div>

              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">
                  Has a sibling already enrolled? (optional)
                </label>
                <SiblingSearchPicker
                  students={students}
                  selectedId={siblingStudentId}
                  onSelect={handleSiblingSelect}
                />
                <p className="text-xs text-ink/40 mt-1">
                  Search by name to auto-fill the guardian details below from that sibling&apos;s record.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="font-mono text-xs uppercase tracking-widest text-ink/50">
                    Parent / Guardian name
                  </label>
                  <input
                    value={form.guardianName}
                    onChange={(e) => setForm((f) => ({ ...f, guardianName: e.target.value }))}
                    className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass"
                  />
                </div>
                <div>
                  <label className="font-mono text-xs uppercase tracking-widest text-ink/50">
                    Contact number
                  </label>
                  <input
                    value={form.guardianPhone}
                    onChange={(e) => setForm((f) => ({ ...f, guardianPhone: e.target.value }))}
                    placeholder="e.g. +92 300 1234567"
                    className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass"
                  />
                </div>
              </div>

              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">
                  Temporary password
                </label>
                <PasswordInput
required
                  minLength={8}
                  value={form.password}
                  onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                  className="mt-1.5"
/>
              </div>

              {error && (
                <p className="text-sm text-red-700 border-l-2 border-red-700 pl-3">{error}</p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full btn-gold rounded-md py-2.5 font-medium disabled:opacity-50"
              >
                {submitting ? "Adding…" : "Add student"}
              </button>
            </form>
          </div>
        </div>
      )}

      {resetTarget && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm flex items-center justify-center z-20 px-4">
          <div className="surface-card w-full max-w-sm p-6">
            <div className="flex items-center justify-between mb-1">
              <h2 className="font-display text-xl text-ink">Reset password</h2>
              <button onClick={() => setResetTarget(null)} className="text-ink/50 hover:text-ink">
                <X size={18} />
              </button>
            </div>
            <p className="text-sm text-ink/50 mb-5">{resetTarget.name}</p>

            {resetSuccess ? (
              <div className="space-y-4">
                <p className="text-sm text-sage">Password updated. Share the new password with the student securely.</p>
                <button
                  onClick={() => setResetTarget(null)}
                  className="w-full rounded-md bg-ink py-2.5 text-paper font-medium hover:bg-ink/90"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleResetPassword} className="space-y-4">
                <div>
                  <label className="font-mono text-xs uppercase tracking-widest text-ink/50">New password</label>
                  <PasswordInput
required
                    minLength={8}
                    autoFocus
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="mt-1.5"
/>
                </div>
                {resetError && <p className="text-sm text-red-700 border-l-2 border-red-700 pl-3">{resetError}</p>}
                <button
                  type="submit"
                  disabled={resetting}
                  className="w-full btn-gold rounded-md py-2.5 font-medium disabled:opacity-50"
                >
                  {resetting ? "Saving…" : "Set new password"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
