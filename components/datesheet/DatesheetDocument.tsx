"use client";

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

type DatesheetEntry = {
  id: string;
  title: string;
  subject: { name: string };
  datesheetDate: string | null;
  durationMins: number | null;
};

function formatDate(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
}

function formatTimeRange(iso: string, durationMins: number | null) {
  const start = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  const fmt = (d: Date) => {
    let h = d.getHours();
    const m = pad(d.getMinutes());
    const ampm = h >= 12 ? "PM" : "AM";
    h = h % 12 || 12;
    return `${h}:${m} ${ampm}`;
  };
  if (!durationMins) return fmt(start);
  const end = new Date(start.getTime() + durationMins * 60000);
  return `${fmt(start)} to ${fmt(end)}`;
}

export function DatesheetDocument({
  schoolName = "Ledger School",
  sessionLabel,
  className,
  sectionName,
  entries,
}: {
  schoolName?: string;
  sessionLabel: string;
  className: string;
  sectionName: string;
  entries: DatesheetEntry[];
}) {
  const scheduled = entries
    .filter((e) => e.datesheetDate)
    .sort((a, b) => new Date(a.datesheetDate!).getTime() - new Date(b.datesheetDate!).getTime());

  return (
    <div className="surface-card p-10 print:border-0 print:p-0">
      <div className="text-right font-mono text-xs text-ink/50 mb-2">
        Dated: {new Date().toLocaleDateString("en-GB")}
      </div>

      <div className="text-center mb-8">
        <p className="font-display text-lg text-ink">{schoolName}</p>
        <p className="font-mono text-xs uppercase tracking-widest text-brass mt-1">
          Session {sessionLabel}
        </p>
        <h1 className="font-display text-2xl text-ink mt-4 uppercase tracking-wide">
          Date Sheet
        </h1>
        <p className="font-display text-lg text-ink/80 mt-1">
          {className} · Section {sectionName}
        </p>
      </div>

      {scheduled.length === 0 ? (
        <p className="text-center text-ink/40 py-10">No exams have been scheduled for this class yet.</p>
      ) : (
        <table className="w-full border border-ink/20 border-collapse">
          <thead>
            <tr className="bg-ink/5">
              <th className="border border-ink/20 px-4 py-2 font-mono text-xs uppercase tracking-widest text-ink/60 text-left">Date</th>
              <th className="border border-ink/20 px-4 py-2 font-mono text-xs uppercase tracking-widest text-ink/60 text-left">Day</th>
              <th className="border border-ink/20 px-4 py-2 font-mono text-xs uppercase tracking-widest text-ink/60 text-left">Subject</th>
              <th className="border border-ink/20 px-4 py-2 font-mono text-xs uppercase tracking-widest text-ink/60 text-left">Time</th>
            </tr>
          </thead>
          <tbody>
            {scheduled.map((e) => {
              const d = new Date(e.datesheetDate!);
              return (
                <tr key={e.id}>
                  <td className="border border-ink/20 px-4 py-2.5 text-ink font-mono text-sm">{formatDate(e.datesheetDate!)}</td>
                  <td className="border border-ink/20 px-4 py-2.5 text-ink text-sm">{DAY_NAMES[d.getDay()]}</td>
                  <td className="border border-ink/20 px-4 py-2.5 text-ink text-sm">{e.subject.name}</td>
                  <td className="border border-ink/20 px-4 py-2.5 text-ink font-mono text-sm">
                    {formatTimeRange(e.datesheetDate!, e.durationMins)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      <p className="text-xs text-ink/40 mt-8 text-center">
        Students must report to their examination room at least 15 minutes before the scheduled time.
      </p>
    </div>
  );
}
