export function AdmissionFunnel({
  active,
  won,
  passive,
}: {
  active: number;
  won: number;
  passive: number;
}) {
  const rows = [
    { label: "Active", value: active, color: "bg-brass" },
    { label: "Won", value: won, color: "bg-sage" },
    { label: "Passive", value: passive, color: "bg-ink/30" },
  ];
  const max = Math.max(active, won, passive, 1);

  return (
    <div className="space-y-4">
      {rows.map((row) => (
        <div key={row.label}>
          <div className="flex justify-between text-sm mb-1">
            <span className="text-ink/70">{row.label}</span>
            <span className="font-mono text-ink">{row.value}</span>
          </div>
          <div className="h-2 bg-ink/5 rounded-full overflow-hidden">
            <div
              className={`h-full ${row.color} rounded-full transition-all`}
              style={{ width: `${(row.value / max) * 100}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
