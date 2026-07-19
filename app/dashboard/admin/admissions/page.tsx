"use client";

import { useEffect, useState, useCallback } from "react";
import { Plus, X, ArrowRight, Check } from "lucide-react";
import { SiblingSearchPicker } from "@/components/students/SiblingSearchPicker";
import { PasswordInput } from "@/components/ui/PasswordInput";

type Admission = {
  id: string;
  applicantName: string;
  appliedFor: string;
  stage: "ENQUIRY" | "ACTIVE" | "WON" | "PASSIVE";
  source: string | null;
  guardianName: string | null;
  guardianPhone: string | null;
  createdAt: string;
  student: { id: string } | null;
};

type Section = { id: string; name: string; class: { name: string } };
type StudentOption = { id: string; name: string; rollNumber: string; guardianName: string | null; guardianPhone: string | null };

const STAGES: Admission["stage"][] = ["ENQUIRY", "ACTIVE", "WON", "PASSIVE"];
const STAGE_LABEL: Record<Admission["stage"], string> = {
  ENQUIRY: "Enquiry",
  ACTIVE: "Active",
  WON: "Won",
  PASSIVE: "Passive",
};
const STAGE_COLOR: Record<Admission["stage"], string> = {
  ENQUIRY: "bg-ink/10 text-ink",
  ACTIVE: "bg-brass/15 text-brass",
  WON: "bg-sage/15 text-sage",
  PASSIVE: "bg-ink/5 text-ink/40",
};

export default function AdmissionsPage() {
  const [admissions, setAdmissions] = useState<Admission[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [existingStudents, setExistingStudents] = useState<StudentOption[]>([]);
  const [siblingStudentId, setSiblingStudentId] = useState("");
  const [loading, setLoading] = useState(true);
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [enrollTarget, setEnrollTarget] = useState<Admission | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enrollSuccessMessage, setEnrollSuccessMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    applicantName: "",
    appliedFor: "",
    source: "Self",
    guardianName: "",
    guardianPhone: "",
  });

  const [enrollForm, setEnrollForm] = useState({
    email: "",
    rollNumber: "",
    sectionId: "",
    password: "",
    guardianName: "",
    guardianPhone: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    const [admRes, secRes, studRes] = await Promise.all([
      fetch("/api/admissions"),
      fetch("/api/sections"),
      fetch("/api/students"),
    ]);
    if (admRes.ok) setAdmissions((await admRes.json()).admissions);
    if (secRes.ok) setSections((await secRes.json()).sections);
    if (studRes.ok) setExistingStudents((await studRes.json()).students);
    setLoading(false);
  }, []);

  function handleSiblingSelect(studentId: string) {
    setSiblingStudentId(studentId);
    if (!studentId) return;
    const sibling = existingStudents.find((s) => s.id === studentId);
    if (sibling) {
      setEnrollForm((f) => ({
        ...f,
        guardianName: sibling.guardianName ?? f.guardianName,
        guardianPhone: sibling.guardianPhone ?? f.guardianPhone,
      }));
    }
  }

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const res = await fetch("/api/admissions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(typeof data.error === "string" ? data.error : "Couldn't create enquiry.");
      setSubmitting(false);
      return;
    }
    setForm({ applicantName: "", appliedFor: "", source: "Self", guardianName: "", guardianPhone: "" });
    setNewModalOpen(false);
    setSubmitting(false);
    loadData();
  }

  async function advanceStage(admission: Admission, stage: Admission["stage"]) {
    if (stage === "WON") {
      openEnroll(admission);
      return;
    }
    setError(null);
    const res = await fetch(`/api/admissions/${admission.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stage }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(typeof data?.error === "string" ? data.error : "Couldn't update that applicant's stage.");
      return;
    }
    loadData();
  }

  async function handleEnroll(e: React.FormEvent) {
    e.preventDefault();
    if (!enrollTarget) return;
    setError(null);
    setSubmitting(true);
    const res = await fetch(`/api/admissions/${enrollTarget.id}/enroll`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(enrollForm),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(typeof data.error === "string" ? data.error : "Couldn't enroll applicant.");
      setSubmitting(false);
      return;
    }
    const data = await res.json();
    setEnrollForm({ email: "", rollNumber: "", sectionId: "", password: "", guardianName: "", guardianPhone: "" });
    setSiblingStudentId("");
    setEnrollTarget(null);
    setSubmitting(false);
    setEnrollSuccessMessage(
      data.feesGenerated > 0
        ? `Enrolled. ${data.feesGenerated} fee voucher${data.feesGenerated > 1 ? "s" : ""} generated automatically.`
        : `Enrolled — but no fees were generated: ${data.feeGenerationSkippedReason}`
    );
    loadData();
  }

  function openEnroll(admission: Admission) {
    setEnrollTarget(admission);
    setEnrollForm((f) => ({
      ...f,
      guardianName: admission.guardianName ?? "",
      guardianPhone: admission.guardianPhone ?? "",
    }));
  }

  const grouped = STAGES.map((stage) => ({
    stage,
    items: admissions.filter((a) => a.stage === stage),
  }));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl text-ink">Admissions</h1>
          <p className="text-ink/50 text-sm mt-1">
            {loading ? "Loading…" : `${admissions.length} applicants in the pipeline`}
          </p>
        </div>
        <button
          onClick={() => setNewModalOpen(true)}
          className="flex items-center gap-2 btn-primary rounded-md px-4 py-2.5 text-sm font-medium"
        >
          <Plus size={16} /> New enquiry
        </button>
      </div>

      {error && (
        <p className="text-sm text-red-700 border-l-2 border-red-700 pl-3 bg-red-50 py-2">{error}</p>
      )}

      {enrollSuccessMessage && (
        <p className={`text-sm border-l-2 pl-3 py-2 flex items-center justify-between ${
          enrollSuccessMessage.includes("no fees were generated")
            ? "text-brass border-brass bg-brass/10"
            : "text-sage border-sage bg-sage/10"
        }`}>
          {enrollSuccessMessage}
          <button onClick={() => setEnrollSuccessMessage(null)} className="text-xs underline ml-3 shrink-0">Dismiss</button>
        </p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {grouped.map(({ stage, items }) => (
          <div key={stage} className="surface-card">
            <div className="px-4 py-3 border-b border-rule flex items-center justify-between">
              <span className="font-mono text-xs uppercase tracking-widest text-ink/50">
                <span className={`px-2 py-0.5 rounded-sm ${STAGE_COLOR[stage]}`}>
                  {STAGE_LABEL[stage]}
                </span>
              </span>
              <span className="font-mono text-xs text-ink/40">{items.length}</span>
            </div>
            <div className="p-3 space-y-2 min-h-[120px]">
              {items.length === 0 && (
                <p className="text-xs text-ink/30 text-center py-6">None</p>
              )}
              {items.map((a) => (
                <div key={a.id} className="border border-rule rounded-sm p-3 bg-[#F4F1E9]">
                  <p className="text-sm text-ink font-medium">{a.applicantName}</p>
                  <p className="text-xs text-ink/50 mt-0.5">Applied: {a.appliedFor}</p>
                  {a.guardianName && (
                    <p className="text-xs text-ink/40 mt-0.5">{a.guardianName}</p>
                  )}
                  <div className="flex items-center gap-2 mt-2">
                    {stage === "ENQUIRY" && (
                      <button
                        onClick={() => advanceStage(a, "ACTIVE")}
                        className="flex items-center gap-1 text-xs text-brass hover:underline"
                      >
                        Move to Active <ArrowRight size={12} />
                      </button>
                    )}
                    {stage === "ACTIVE" && (
                      <>
                        <button
                          onClick={() => advanceStage(a, "WON")}
                          className="flex items-center gap-1 text-xs text-sage hover:underline"
                        >
                          Enroll <Check size={12} />
                        </button>
                        <button
                          onClick={() => advanceStage(a, "PASSIVE")}
                          className="text-xs text-ink/40 hover:underline"
                        >
                          Mark passive
                        </button>
                      </>
                    )}
                    {stage === "WON" && (
                      <span className="text-xs text-sage">Enrolled</span>
                    )}
                    {stage === "PASSIVE" && (
                      <button
                        onClick={() => advanceStage(a, "ENQUIRY")}
                        className="text-xs text-ink/40 hover:underline"
                      >
                        Reopen
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {newModalOpen && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm flex items-center justify-center z-20 px-4">
          <div className="surface-card w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-display text-xl text-ink">New enquiry</h2>
              <button onClick={() => setNewModalOpen(false)} className="text-ink/50 hover:text-ink">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">
                  Applicant name
                </label>
                <input
                  required
                  value={form.applicantName}
                  onChange={(e) => setForm((f) => ({ ...f, applicantName: e.target.value }))}
                  className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass"
                />
              </div>
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">
                  Applied for (class)
                </label>
                <input
                  required
                  value={form.appliedFor}
                  onChange={(e) => setForm((f) => ({ ...f, appliedFor: e.target.value }))}
                  placeholder="e.g. Grade 9"
                  className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass"
                />
              </div>
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Source</label>
                <select
                  value={form.source}
                  onChange={(e) => setForm((f) => ({ ...f, source: e.target.value }))}
                  className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass"
                >
                  <option value="Self">Self</option>
                  <option value="Online">Online</option>
                  <option value="Referral">Referral</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="font-mono text-xs uppercase tracking-widest text-ink/50">
                    Guardian name
                  </label>
                  <input
                    value={form.guardianName}
                    onChange={(e) => setForm((f) => ({ ...f, guardianName: e.target.value }))}
                    className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass"
                  />
                </div>
                <div>
                  <label className="font-mono text-xs uppercase tracking-widest text-ink/50">
                    Guardian phone
                  </label>
                  <input
                    value={form.guardianPhone}
                    onChange={(e) => setForm((f) => ({ ...f, guardianPhone: e.target.value }))}
                    className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass"
                  />
                </div>
              </div>

              {error && <p className="text-sm text-red-700 border-l-2 border-red-700 pl-3">{error}</p>}

              <button
                type="submit"
                disabled={submitting}
                className="w-full btn-gold rounded-md py-2.5 font-medium disabled:opacity-50"
              >
                {submitting ? "Saving…" : "Add enquiry"}
              </button>
            </form>
          </div>
        </div>
      )}

      {enrollTarget && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm flex items-center justify-center z-20 px-4">
          <div className="surface-card w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-2">
              <h2 className="font-display text-xl text-ink">Enroll {enrollTarget.applicantName}</h2>
              <button
                onClick={() => { setEnrollTarget(null); setSiblingStudentId(""); }}
                className="text-ink/50 hover:text-ink"
              >
                <X size={18} />
              </button>
            </div>
            <p className="text-sm text-ink/50 mb-6">
              This creates a student account and login for this applicant.
            </p>
            <form onSubmit={handleEnroll} className="space-y-4">
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Email</label>
                <input
                  type="email"
                  required
                  value={enrollForm.email}
                  onChange={(e) => setEnrollForm((f) => ({ ...f, email: e.target.value }))}
                  className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="font-mono text-xs uppercase tracking-widest text-ink/50">
                    Roll number
                  </label>
                  <input
                    required
                    value={enrollForm.rollNumber}
                    onChange={(e) => setEnrollForm((f) => ({ ...f, rollNumber: e.target.value }))}
                    className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass"
                  />
                </div>
                <div>
                  <label className="font-mono text-xs uppercase tracking-widest text-ink/50">
                    Class / Section
                  </label>
                  <select
                    required
                    value={enrollForm.sectionId}
                    onChange={(e) => setEnrollForm((f) => ({ ...f, sectionId: e.target.value }))}
                    className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass"
                  >
                    <option value="">Select…</option>
                    {sections.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.class.name} · {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">
                  Has a sibling already enrolled? (optional)
                </label>
                <SiblingSearchPicker
                  students={existingStudents}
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
                    value={enrollForm.guardianName}
                    onChange={(e) => setEnrollForm((f) => ({ ...f, guardianName: e.target.value }))}
                    className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass"
                  />
                </div>
                <div>
                  <label className="font-mono text-xs uppercase tracking-widest text-ink/50">
                    Contact number
                  </label>
                  <input
                    value={enrollForm.guardianPhone}
                    onChange={(e) => setEnrollForm((f) => ({ ...f, guardianPhone: e.target.value }))}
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
                  value={enrollForm.password}
                  onChange={(e) => setEnrollForm((f) => ({ ...f, password: e.target.value }))}
                  className="mt-1.5"
/>
              </div>

              {error && <p className="text-sm text-red-700 border-l-2 border-red-700 pl-3">{error}</p>}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-sm bg-sage py-2.5 text-paper font-medium hover:bg-sage/90 disabled:opacity-50"
              >
                {submitting ? "Enrolling…" : "Enroll student"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
