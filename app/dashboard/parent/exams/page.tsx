"use client";

import { useEffect, useState } from "react";
import { Printer } from "lucide-react";
import { ChildSwitcher, useActiveChild } from "@/components/parent/ChildSwitcher";
import { DatesheetDocument } from "@/components/datesheet/DatesheetDocument";

type Submission = {
  id: string;
  status: string;
  score: number | null;
  remarks: string | null;
  assessment: { title: string; maxScore: number; datesheetDate: string | null; subject: { name: string } };
};

type DatesheetEntry = {
  id: string;
  title: string;
  subject: { name: string };
  datesheetDate: string | null;
  durationMins: number | null;
};

function GradeCell({ s }: { s: Submission }) {
  if (s.status === "GRADED") {
    return <span className="font-mono text-ink">{s.score}/{s.assessment.maxScore}</span>;
  }
  if (s.status === "MISSING") {
    return <span className="font-mono text-red-700 font-medium">A</span>;
  }
  return <span className="text-ink/30">—</span>;
}

export default function ParentExamsPage() {
  const { activeChild } = useActiveChild();
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [tab, setTab] = useState<"grades" | "datesheet">("grades");
  const [datesheetEntries, setDatesheetEntries] = useState<DatesheetEntry[]>([]);
  const [classInfo, setClassInfo] = useState({ className: "", sectionName: "" });
  const [sessionLabel, setSessionLabel] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!activeChild) return;
    setLoading(true);
    fetch(`/api/parent/exams?studentId=${activeChild.id}`)
      .then((r) => r.json())
      .then((d) => setSubmissions(d.submissions ?? []))
      .finally(() => setLoading(false));
    fetch(`/api/parent/datesheet?studentId=${activeChild.id}`)
      .then((r) => r.json())
      .then((d) => {
        setDatesheetEntries(d.entries ?? []);
        setClassInfo({ className: d.className ?? "", sectionName: d.sectionName ?? "" });
      });
  }, [activeChild]);

  useEffect(() => {
    fetch("/api/sessions").then((r) => r.json()).then((d) => setSessionLabel(d.current?.label ?? ""));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl text-ink">Results & Datesheets</h1>
          <p className="text-ink/50 text-sm mt-1">Quiz and exam grades for your child.</p>
        </div>
        <div className="flex border border-rule rounded-sm overflow-hidden">
          <button
            onClick={() => setTab("grades")}
            className={`px-4 py-2 text-sm ${tab === "grades" ? "bg-ink text-paper" : "text-ink/60 hover:bg-ink/5"}`}
          >
            Grades
          </button>
          <button
            onClick={() => setTab("datesheet")}
            className={`px-4 py-2 text-sm ${tab === "datesheet" ? "bg-ink text-paper" : "text-ink/60 hover:bg-ink/5"}`}
          >
            Datesheet
          </button>
        </div>
      </div>

      <ChildSwitcher />

      {tab === "grades" && (
        <div className="surface-card overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-rule bg-ink/5 text-left">
                <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Title</th>
                <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Subject</th>
                <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Date</th>
                <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Grade</th>
                <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Remarks</th>
              </tr>
            </thead>
            <tbody>
              {!loading && submissions.length === 0 && (
                <tr><td colSpan={5} className="px-5 py-10 text-center text-ink/40">No assessments yet.</td></tr>
              )}
              {submissions.map((s) => (
                <tr key={s.id} className="border-b border-rule last:border-0">
                  <td className="px-5 py-3 text-ink">{s.assessment.title}</td>
                  <td className="px-5 py-3 text-ink/70">{s.assessment.subject.name}</td>
                  <td className="px-5 py-3 text-ink/70 text-xs font-mono">
                    {s.assessment.datesheetDate ? new Date(s.assessment.datesheetDate).toLocaleDateString() : "—"}
                  </td>
                  <td className="px-5 py-3"><GradeCell s={s} /></td>
                  <td className="px-5 py-3 text-ink/50 text-xs">{s.remarks ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "datesheet" && (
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
            className={classInfo.className}
            sectionName={classInfo.sectionName}
            entries={datesheetEntries}
          />
        </>
      )}
    </div>
  );
}
