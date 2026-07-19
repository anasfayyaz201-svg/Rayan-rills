"use client";

import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from "recharts";

export function GenderDonut({ boys, girls }: { boys: number; girls: number }) {
  const total = boys + girls;
  const data = [
    { name: "Boys", value: boys, color: "#5C7266" },
    { name: "Girls", value: girls, color: "#B8963E" },
  ];

  if (total === 0) {
    return (
      <div className="h-56 flex items-center justify-center text-ink/40 text-sm">
        No students enrolled yet.
      </div>
    );
  }

  return (
    <div className="h-56">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius={55}
            outerRadius={80}
            paddingAngle={2}
          >
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip />
          <Legend
            verticalAlign="bottom"
            height={24}
            formatter={(value) => <span className="text-ink/70 text-sm">{value}</span>}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
