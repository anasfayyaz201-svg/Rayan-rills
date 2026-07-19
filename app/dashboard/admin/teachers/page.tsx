"use client";

import { useEffect, useState, useCallback } from "react";
import { Plus, X, Trash2, KeyRound, UserX, GraduationCap, UserCheck, BookOpen } from "lucide-react";
import { StatCard } from "@/components/dashboard/StatCard";
import { PasswordInput } from "@/components/ui/PasswordInput";

type Section = { id: string; name: string; class: { name: string } };
type Subject = { id: string; name: string };
type Teacher = {
  id: string;
  name: string;
  employeeCode: string;
  qualification: string | null;
  phone: string | null;
  user: { email: string; status: string };
  subjectAssignments: { id: string; subject: Subject; section: Section }[];
};

export default function TeachersPage() {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [manageTarget, setManageTarget] = useState<Teacher | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [manageError, setManageError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [newAssignment, setNewAssignment] = useState({ subjectId: "", sectionId: "" });
  const [resetTarget, setResetTarget] = useState<Teacher | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetSuccess, setResetSuccess] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [deactivateTarget, setDeactivateTarget] = useState<Teacher | null>(null);
  const [deactivating, setDeactivating] = useState(false);
  const [deactivateError, setDeactivateError] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: "",
    email: "",
    employeeCode: "",
    gender: "",
    qualification: "",
    phone: "",
    password: "",
  });
  const [assignments, setAssignments] = useState<{ subjectId: string; sectionId: string }[]>([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    const [tRes, sRes, subRes] = await Promise.all([
      fetch("/api/teachers"),
      fetch("/api/sections"),
      fetch("/api/subjects"),
    ]);
    if (tRes.ok) setTeachers((await tRes.json()).teachers);
    if (sRes.ok) setSections((await sRes.json()).sections);
    if (subRes.ok) setSubjects((await subRes.json()).subjects);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function addAssignmentRow() {
    setAssignments((a) => [...a, { subjectId: "", sectionId: "" }]);
  }
  function updateAssignment(i: number, field: "subjectId" | "sectionId", value: string) {
    setAssignments((a) => a.map((row, idx) => (idx === i ? { ...row, [field]: value } : row)));
  }
  function removeAssignment(i: number) {
    setAssignments((a) => a.filter((_, idx) => idx !== i));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    const validAssignments = assignments.filter((a) => a.subjectId && a.sectionId);

    const res = await fetch("/api/teachers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        gender: form.gender || undefined,
        subjectIds: validAssignments.map((a) => a.subjectId),
        sectionIds: validAssignments.map((a) => a.sectionId),
      }),
    });

    if (!res.ok) {
      const data = await res.json();
      setError(typeof data.error === "string" ? data.error : "Couldn't add teacher.");
      setSubmitting(false);
      return;
    }

    setForm({ name: "", email: "", employeeCode: "", gender: "", qualification: "", phone: "", password: "" });
    setAssignments([]);
    setModalOpen(false);
    setSubmitting(false);
    loadData();
  }

  async function handleAddAssignment(e: React.FormEvent) {
    e.preventDefault();
    if (!manageTarget || !newAssignment.subjectId || !newAssignment.sectionId) return;
    setManageError(null);
    const res = await fetch(`/api/teachers/${manageTarget.id}/assignments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newAssignment),
    });
    if (!res.ok) {
      const data = await res.json();
      setManageError(typeof data.error === "string" ? data.error : "Couldn't add that assignment.");
      return;
    }
    setNewAssignment({ subjectId: "", sectionId: "" });
    await refreshManageTarget();
  }

  async function handleRemoveAssignment(assignmentId: string) {
    setManageError(null);
    const res = await fetch(`/api/teacher-assignments/${assignmentId}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setManageError(typeof data?.error === "string" ? data.error : "Couldn't remove that assignment.");
      return;
    }
    await refreshManageTarget();
  }

  async function refreshManageTarget() {
    const res = await fetch("/api/teachers");
    if (!res.ok) return;
    const { teachers: fresh } = await res.json();
    setTeachers(fresh);
    setManageTarget((prev) => (prev ? fresh.find((t: Teacher) => t.id === prev.id) ?? null : null));
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!resetTarget) return;
    setResetError(null);
    setResetting(true);
    const res = await fetch(`/api/teachers/${resetTarget.id}/password`, {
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

  async function handleDeactivate() {
    if (!deactivateTarget) return;
    setDeactivateError(null);
    setDeactivating(true);
    const res = await fetch(`/api/teachers/${deactivateTarget.id}/deactivate`, { method: "POST" });
    setDeactivating(false);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setDeactivateError(typeof data?.error === "string" ? data.error : "Couldn't remove this teacher.");
      return;
    }
    setDeactivateTarget(null);
    loadData();
  }

  async function handleStatusChange(teacherId: string, status: string) {
    setStatusError(null);
    setTeachers((prev) => prev.map((t) => (t.id === teacherId ? { ...t, user: { ...t.user, status } } : t)));
    const res = await fetch(`/api/teachers/${teacherId}/status`, {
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
          <h1 className="font-display text-2xl text-ink">Teachers</h1>
          <p className="text-ink/50 text-sm mt-1">
            {loading ? "Loading…" : `${teachers.length} teaching staff`}
          </p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="flex items-center gap-2 btn-primary rounded-md px-4 py-2.5 text-sm font-medium"
        >
          <Plus size={16} /> Add teacher
        </button>
      </div>

      {statusError && (
        <p className="text-sm text-red-700 border-l-2 border-red-700 pl-3 bg-red-50 py-2">{statusError}</p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          icon={GraduationCap}
          label="Teaching staff"
          value={teachers.length}
          accent="ink"
          sub={[{ label: "Total", value: teachers.length }]}
        />
        <StatCard
          icon={UserCheck}
          label="Active"
          value={teachers.filter((t) => t.user.status === "ACTIVE").length}
          accent="sage"
          sub={[{ label: "Currently active", value: teachers.filter((t) => t.user.status === "ACTIVE").length }]}
        />
        <StatCard
          icon={BookOpen}
          label="Subject assignments"
          value={teachers.reduce((sum, t) => sum + t.subjectAssignments.length, 0)}
          accent="brass"
          sub={[{ label: "Across all teachers", value: teachers.reduce((sum, t) => sum + t.subjectAssignments.length, 0) }]}
        />
      </div>

      <div className="surface-card overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-rule bg-ink/5 text-left">
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Code</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Name</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Email</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Phone</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Assigned to</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Status</th>
              <th className="px-5 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {!loading && teachers.length === 0 && (
              <tr>
                <td colSpan={7} className="px-5 py-10 text-center text-ink/40">
                  No teachers yet. Add your first teacher to get started.
                </td>
              </tr>
            )}
            {teachers.map((t) => (
              <tr key={t.id} className="border-b border-rule last:border-0 hover:bg-ink/5">
                <td className="px-5 py-3 font-mono text-ink/70">{t.employeeCode}</td>
                <td className="px-5 py-3 text-ink">{t.name}</td>
                <td className="px-5 py-3 text-ink/70">{t.user.email}</td>
                <td className="px-5 py-3 text-ink/70 text-xs">{t.phone ?? "—"}</td>
                <td className="px-5 py-3 text-ink/70">
                  {t.subjectAssignments.length === 0
                    ? "—"
                    : t.subjectAssignments
                        .map((a) => `${a.subject.name} (${a.section.class.name}·${a.section.name})`)
                        .join(", ")}
                </td>
                <td className="px-5 py-3">
                  <select
                    value={t.user.status}
                    onChange={(e) => handleStatusChange(t.id, e.target.value)}
                    className={`text-xs font-mono px-2 py-1 rounded-sm border-0 outline-none cursor-pointer ${
                      t.user.status === "ACTIVE" ? "bg-sage/10 text-sage" :
                      t.user.status === "SUSPENDED" ? "bg-red-100 text-red-700" :
                      "bg-ink/5 text-ink/40"
                    }`}
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="SUSPENDED">SUSPENDED</option>
                    <option value="ARCHIVED">ARCHIVED</option>
                  </select>
                </td>
                <td className="px-5 py-3 text-right whitespace-nowrap">
                  <button
                    onClick={() => { setManageTarget(t); setManageError(null); }}
                    className="text-xs text-brass hover:underline mr-3"
                  >
                    Manage subjects
                  </button>
                  <button
                    onClick={() => { setResetTarget(t); setResetError(null); setResetSuccess(false); setNewPassword(""); }}
                    className="text-xs text-ink/50 hover:text-ink hover:underline mr-3"
                  >
                    <KeyRound size={12} className="inline mr-0.5" /> Reset password
                  </button>
                  <button
                    onClick={() => { setDeactivateTarget(t); setDeactivateError(null); }}
                    className="text-xs text-ink/50 hover:text-red-700 hover:underline"
                  >
                    <UserX size={12} className="inline mr-0.5" /> Remove
                  </button>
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
              <h2 className="font-display text-xl text-ink">Add teacher</h2>
              <button onClick={() => setModalOpen(false)} className="text-ink/50 hover:text-ink">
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
              <div className="grid grid-cols-2 gap-4">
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
                <div>
                  <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Employee code</label>
                  <input
                    required
                    value={form.employeeCode}
                    onChange={(e) => setForm((f) => ({ ...f, employeeCode: e.target.value }))}
                    className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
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
                <div>
                  <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Qualification</label>
                  <input
                    value={form.qualification}
                    onChange={(e) => setForm((f) => ({ ...f, qualification: e.target.value }))}
                    className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass"
                  />
                </div>
              </div>
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Contact number</label>
                <input
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                  placeholder="e.g. +92 300 1234567"
                  className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass"
                />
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

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="font-mono text-xs uppercase tracking-widest text-ink/50">
                    Subject assignments
                  </label>
                  <button
                    type="button"
                    onClick={addAssignmentRow}
                    className="text-xs text-brass hover:underline"
                  >
                    + Add
                  </button>
                </div>
                {assignments.length === 0 && (
                  <p className="text-xs text-ink/30">No assignments added yet (optional).</p>
                )}
                <div className="space-y-2">
                  {assignments.map((row, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <select
                        value={row.subjectId}
                        onChange={(e) => updateAssignment(i, "subjectId", e.target.value)}
                        className="flex-1 border-b border-rule bg-transparent py-1.5 text-sm text-ink outline-none focus:border-brass"
                      >
                        <option value="">Subject…</option>
                        {subjects.map((s) => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </select>
                      <select
                        value={row.sectionId}
                        onChange={(e) => updateAssignment(i, "sectionId", e.target.value)}
                        className="flex-1 border-b border-rule bg-transparent py-1.5 text-sm text-ink outline-none focus:border-brass"
                      >
                        <option value="">Section…</option>
                        {sections.map((s) => (
                          <option key={s.id} value={s.id}>{s.class.name} · {s.name}</option>
                        ))}
                      </select>
                      <button type="button" onClick={() => removeAssignment(i)} className="text-ink/40 hover:text-red-700">
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {error && <p className="text-sm text-red-700 border-l-2 border-red-700 pl-3">{error}</p>}

              <button
                type="submit"
                disabled={submitting}
                className="w-full btn-gold rounded-md py-2.5 font-medium disabled:opacity-50"
              >
                {submitting ? "Adding…" : "Add teacher"}
              </button>
            </form>
          </div>
        </div>
      )}

      {manageTarget && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm flex items-center justify-center z-20 px-4">
          <div className="surface-card w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-1">
              <h2 className="font-display text-xl text-ink">Manage subjects</h2>
              <button onClick={() => setManageTarget(null)} className="text-ink/50 hover:text-ink">
                <X size={18} />
              </button>
            </div>
            <p className="text-sm text-ink/50 mb-5">{manageTarget.name}</p>

            <div className="space-y-2 mb-5">
              {manageTarget.subjectAssignments.length === 0 && (
                <p className="text-xs text-ink/30">No subjects assigned yet.</p>
              )}
              {manageTarget.subjectAssignments.map((a) => (
                <div key={a.id} className="flex items-center justify-between border border-rule rounded-sm px-3 py-2 bg-[#F4F1E9]">
                  <span className="text-sm text-ink">
                    {a.subject.name} <span className="text-ink/40 font-mono text-xs">· {a.section.class.name} {a.section.name}</span>
                  </span>
                  <button onClick={() => handleRemoveAssignment(a.id)} className="text-ink/40 hover:text-red-700">
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddAssignment} className="space-y-3 border-t border-rule pt-4">
              <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Add subject</label>
              <div className="flex items-center gap-2">
                <select
                  value={newAssignment.subjectId}
                  onChange={(e) => setNewAssignment((a) => ({ ...a, subjectId: e.target.value }))}
                  className="flex-1 border-b border-rule bg-transparent py-1.5 text-sm text-ink outline-none focus:border-brass"
                >
                  <option value="">Subject…</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
                <select
                  value={newAssignment.sectionId}
                  onChange={(e) => setNewAssignment((a) => ({ ...a, sectionId: e.target.value }))}
                  className="flex-1 border-b border-rule bg-transparent py-1.5 text-sm text-ink outline-none focus:border-brass"
                >
                  <option value="">Section…</option>
                  {sections.map((s) => (
                    <option key={s.id} value={s.id}>{s.class.name} · {s.name}</option>
                  ))}
                </select>
              </div>
              {manageError && <p className="text-sm text-red-700 border-l-2 border-red-700 pl-3">{manageError}</p>}
              <button
                type="submit"
                disabled={!newAssignment.subjectId || !newAssignment.sectionId}
                className="w-full btn-gold rounded-md py-2.5 font-medium disabled:opacity-50"
              >
                Add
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
                <p className="text-sm text-sage">Password updated. Share the new password with the teacher securely.</p>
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

      {deactivateTarget && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm flex items-center justify-center z-20 px-4">
          <div className="surface-card w-full max-w-sm p-6">
            <div className="flex items-center justify-between mb-2">
              <h2 className="font-display text-xl text-ink">Remove {deactivateTarget.name}</h2>
              <button onClick={() => setDeactivateTarget(null)} className="text-ink/50 hover:text-ink">
                <X size={18} />
              </button>
            </div>
            <p className="text-sm text-ink/50 mb-6">
              This archives their account and removes portal access. Their historical records (grades, homework, timetable) are kept.
            </p>
            {deactivateError && (
              <p className="text-sm text-red-700 border-l-2 border-red-700 pl-3 mb-4">{deactivateError}</p>
            )}
            <button
              onClick={handleDeactivate}
              disabled={deactivating}
              className="w-full rounded-md bg-red-700 py-2.5 text-paper font-medium hover:bg-red-800 disabled:opacity-50"
            >
              {deactivating ? "Removing…" : "Confirm removal"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
