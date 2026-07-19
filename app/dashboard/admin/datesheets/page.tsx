"use client";

import { useEffect, useState, useCallback } from "react";
import { Plus, Trash2, Check, Printer, Pencil } from "lucide-react";
import { DatesheetDocument } from "@/components/datesheet/DatesheetDocument";

type Section = { id: string; name: string; class: { name: string } };
type SubjectOption = { subjectId: string; subjectName: string; teacherName: string };
type Assessment = {
  id: string;
  title: string;
  type: string;
  maxScore: number;
  durationMins: number | null;
  datesheetDate: string | null;
  subject: { id: string; name: string };
  createdBy: { name: string };
};

function toLocalInputValue(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function DatesheetsPage() {
  const [sections, setSections] = useState<Section[]>([]);
  const [sectionId, setSectionId] = useState("");
  const [subjectOptions, setSubjectOptions] = useState<SubjectOption[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [loading, setLoading] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [addError, setAddError] = useState<string | null>(null);

  const [newRow, setNewRow] = useState({ title: "", subjectId: "", datesheetDate: "", durationMins: "60", maxScore: "50" });
  const [viewMode, setViewMode] = useState<"build" | "preview">("build");
  const [sessionLabel, setSessionLabel] = useState("");

  useEffect(() => {
    fetch("/api/sessions")
      .then((r) => r.json())
      .then((d) => setSessionLabel(d.current?.label ?? ""));
  }, []);

  useEffect(() => {
    fetch("/api/sections")
      .then((r) => r.json())
      .then((d) => {
        setSections(d.sections);
        if (d.sections[0]) setSectionId(d.sections[0].id);
      });
  }, []);

  const loadData = useCallback(async () => {
    if (!sectionId) return;
    setLoading(true);
    const [aRes, soRes] = await Promise.all([
      fetch(`/api/assessments?sectionId=${sectionId}&type=EXAM`),
      fetch(`/api/sections/${sectionId}/assignments`),
    ]);
    if (aRes.ok) setAssessments((await aRes.json()).assessments);
    if (soRes.ok) setSubjectOptions((await soRes.json()).assignments);
    setLoading(false);
  }, [sectionId]);

  useEffect(() => { loadData(); }, [loadData]);

  async function addRow(e: React.FormEvent) {
    e.preventDefault();
    setAddError(null);
    const res = await fetch("/api/assessments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: newRow.title || "Exam",
        type: "EXAM",
        subjectId: newRow.subjectId,
        sectionId,
        maxScore: Number(newRow.maxScore),
        durationMins: Number(newRow.durationMins),
        datesheetDate: newRow.datesheetDate || undefined,
      }),
    });
    if (!res.ok) {
      const data = await res.json();
      setAddError(typeof data.error === "string" ? data.error : "Couldn't add row.");
      return;
    }
    setNewRow({ title: "", subjectId: "", datesheetDate: "", durationMins: "60", maxScore: "50" });
    loadData();
  }

  async function updateRow(id: string, field: string, value: string) {
    setSavingId(id);
    setAddError(null);
    const body: Record<string, unknown> = {};
    if (field === "subjectId") body.subjectId = value;
    if (field === "datesheetDate") body.datesheetDate = value;
    if (field === "durationMins") body.durationMins = Number(value);
    if (field === "maxScore") body.maxScore = Number(value);
    if (field === "title") body.title = value;

    const res = await fetch(`/api/assessments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setSavingId(null);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setAddError(typeof data?.error === "string" ? data.error : "Couldn't save that change.");
      // Reload so the field snaps back to its real saved value instead of
      // showing an edit that silently didn't take.
      loadData();
      return;
    }
    loadData();
  }

  async function deleteRow(id: string) {
    setAddError(null);
    const res = await fetch(`/api/assessments/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setAddError(typeof data?.error === "string" ? data.error : "Couldn't delete that row.");
      return;
    }
    loadData();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl text-ink">Test System — Datesheet Builder</h1>
          <p className="text-ink/50 text-sm mt-1">
            Build the exam schedule for a class. Each row is shown to that class&apos;s students and to the teacher who grades it.
          </p>
        </div>
        <button
          onClick={() => setViewMode(viewMode === "build" ? "preview" : "build")}
          className="flex items-center gap-2 rounded-sm border border-ink/20 px-4 py-2.5 text-ink text-sm font-medium hover:border-ink/40 shrink-0"
        >
          {viewMode === "build" ? <Printer size={16} /> : <Pencil size={16} />}
          {viewMode === "build" ? "Preview datesheet" : "Back to editing"}
        </button>
      </div>

      <div>
        <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Class</label>
        <select
          value={sectionId}
          onChange={(e) => setSectionId(e.target.value)}
          className="mt-1.5 block border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass min-w-[220px]"
        >
          {sections.map((s) => (
            <option key={s.id} value={s.id}>{s.class.name} · {s.name}</option>
          ))}
        </select>
      </div>

      {viewMode === "preview" ? (
        <>
          <div className="flex justify-end print:hidden">
            <button
              onClick={() => window.print()}
              className="flex items-center gap-2 btn-primary rounded-md px-4 py-2.5 text-sm font-medium"
            >
              <Printer size={16} /> Print
            </button>
          </div>
          <DatesheetDocument
            sessionLabel={sessionLabel}
            className={sections.find((s) => s.id === sectionId)?.class.name ?? ""}
            sectionName={sections.find((s) => s.id === sectionId)?.name ?? ""}
            entries={assessments}
          />
        </>
      ) : (
      <>
      <div className="surface-card overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-rule bg-ink/5 text-left">
              <th className="px-4 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Title</th>
              <th className="px-4 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Subject</th>
              <th className="px-4 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Date &amp; time</th>
              <th className="px-4 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Duration (min)</th>
              <th className="px-4 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Max score</th>
              <th className="px-4 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Teacher</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-ink/40">Loading…</td></tr>
            )}
            {!loading && assessments.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-ink/40">No exams scheduled for this class yet.</td></tr>
            )}
            {assessments.map((a) => (
              <tr key={a.id} className="border-b border-rule last:border-0">
                <td className="px-4 py-2">
                  <input
                    defaultValue={a.title}
                    onBlur={(e) => e.target.value !== a.title && updateRow(a.id, "title", e.target.value)}
                    className="w-full bg-transparent py-1 text-ink outline-none focus:border-b focus:border-brass text-sm"
                  />
                </td>
                <td className="px-4 py-2">
                  <select
                    defaultValue={a.subject.id}
                    onChange={(e) => updateRow(a.id, "subjectId", e.target.value)}
                    className="bg-transparent py-1 text-ink outline-none text-sm"
                  >
                    {subjectOptions.map((o) => (
                      <option key={o.subjectId} value={o.subjectId}>{o.subjectName}</option>
                    ))}
                  </select>
                </td>
                <td className="px-4 py-2">
                  <input
                    type="datetime-local"
                    defaultValue={toLocalInputValue(a.datesheetDate)}
                    onChange={(e) => updateRow(a.id, "datesheetDate", e.target.value)}
                    className="bg-transparent py-1 text-ink outline-none text-sm font-mono"
                  />
                </td>
                <td className="px-4 py-2">
                  <input
                    type="number"
                    defaultValue={a.durationMins ?? ""}
                    onBlur={(e) => updateRow(a.id, "durationMins", e.target.value)}
                    className="w-16 bg-transparent py-1 text-ink outline-none text-sm font-mono"
                  />
                </td>
                <td className="px-4 py-2">
                  <input
                    type="number"
                    defaultValue={a.maxScore}
                    onBlur={(e) => updateRow(a.id, "maxScore", e.target.value)}
                    className="w-16 bg-transparent py-1 text-ink outline-none text-sm font-mono"
                  />
                </td>
                <td className="px-4 py-2 text-ink/50 text-xs">{a.createdBy.name}</td>
                <td className="px-4 py-2 text-right">
                  {savingId === a.id ? (
                    <Check size={14} className="text-sage inline" />
                  ) : (
                    <button onClick={() => deleteRow(a.id)} className="text-ink/30 hover:text-red-700">
                      <Trash2 size={14} />
                    </button>
                  )}
                </td>
              </tr>
            ))}

            {/* Add-row form */}
            <tr className="bg-ink/5">
              <td className="px-4 py-2">
                <input
                  value={newRow.title}
                  onChange={(e) => setNewRow((r) => ({ ...r, title: e.target.value }))}
                  placeholder="e.g. Mid-Term Exam"
                  className="w-full bg-transparent py-1 text-ink outline-none text-sm placeholder:text-ink/30"
                />
              </td>
              <td className="px-4 py-2">
                <select
                  value={newRow.subjectId}
                  onChange={(e) => setNewRow((r) => ({ ...r, subjectId: e.target.value }))}
                  className="bg-transparent py-1 text-ink outline-none text-sm"
                >
                  <option value="">Select…</option>
                  {subjectOptions.map((o) => (
                    <option key={o.subjectId} value={o.subjectId}>{o.subjectName}</option>
                  ))}
                </select>
              </td>
              <td className="px-4 py-2">
                <input
                  type="datetime-local"
                  value={newRow.datesheetDate}
                  onChange={(e) => setNewRow((r) => ({ ...r, datesheetDate: e.target.value }))}
                  className="bg-transparent py-1 text-ink outline-none text-sm font-mono"
                />
              </td>
              <td className="px-4 py-2">
                <input
                  type="number"
                  value={newRow.durationMins}
                  onChange={(e) => setNewRow((r) => ({ ...r, durationMins: e.target.value }))}
                  className="w-16 bg-transparent py-1 text-ink outline-none text-sm font-mono"
                />
              </td>
              <td className="px-4 py-2">
                <input
                  type="number"
                  value={newRow.maxScore}
                  onChange={(e) => setNewRow((r) => ({ ...r, maxScore: e.target.value }))}
                  className="w-16 bg-transparent py-1 text-ink outline-none text-sm font-mono"
                />
              </td>
              <td className="px-4 py-2 text-ink/30 text-xs">auto-assigned</td>
              <td className="px-4 py-2 text-right">
                <button
                  onClick={addRow}
                  disabled={!newRow.subjectId}
                  className="text-brass hover:text-brass/70 disabled:opacity-30"
                >
                  <Plus size={16} />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {addError && <p className="text-sm text-red-700 border-l-2 border-red-700 pl-3">{addError}</p>}
      {subjectOptions.length === 0 && !loading && (
        <p className="text-xs text-ink/40">
          No teacher is assigned to any subject in this class yet — assign one under Teachers before building a datesheet.
        </p>
      )}
      </>
      )}
    </div>
  );
}
