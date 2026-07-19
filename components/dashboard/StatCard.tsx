import type { LucideIcon } from "lucide-react";

const ACCENTS = {
  ink: {
    badge: "bg-gradient-to-br from-ink-soft to-ink text-brass-light",
    ring: "ring-1 ring-inset ring-white/10",
  },
  sage: {
    badge: "bg-gradient-to-br from-sage-light to-sage text-paper",
    ring: "ring-1 ring-inset ring-white/15",
  },
  brass: {
    badge: "gradient-brass text-[#23180A]",
    ring: "ring-1 ring-inset ring-white/30",
  },
};

export function StatCard({
  icon: Icon,
  label,
  value,
  sub,
  accent = "ink",
}: {
  icon: LucideIcon;
  label: string;
  value: number;
  sub: { label: string; value: number }[];
  accent?: keyof typeof ACCENTS;
}) {
  const colors = ACCENTS[accent];
  return (
    <div className="surface-card p-5 flex gap-4 hover:-translate-y-0.5">
      <div className={`h-11 w-11 rounded-lg flex items-center justify-center shrink-0 shadow-sm ${colors.badge} ${colors.ring}`}>
        <Icon size={20} strokeWidth={1.75} />
      </div>
      <div className="min-w-0">
        <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-ink/45">
          {label}
        </p>
        <p className="font-display text-[29px] leading-none text-ink mt-1.5 tabular-nums">
          {value}
        </p>
        <p className="text-xs text-ink/45 mt-2 truncate">
          {sub.map((s, i) => (
            <span key={s.label}>
              {i > 0 && <span className="mx-1 text-ink/20">·</span>}
              {s.label} <span className="font-mono text-ink/60">{s.value}</span>
            </span>
          ))}
        </p>
      </div>
    </div>
  );
}
