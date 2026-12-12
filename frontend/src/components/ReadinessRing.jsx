import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import { NumberTicker } from "@/components/magic/NumberTicker";

export default function ReadinessRing({ readiness = 0 }) {
  const pct = Math.min(100, Math.max(0, Math.round(Number(readiness) || 0)));
  const data = [
    { name: "Ready", value: pct },
    { name: "Remaining", value: Math.max(0, 100 - pct) },
  ];

  return (
    <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            innerRadius={32}
            outerRadius={42}
            startAngle={90}
            endAngle={-270}
            stroke="none"
            isAnimationActive={false}
          >
            <Cell fill="var(--primary)" />
            <Cell fill="var(--surface-muted)" />
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <NumberTicker
          value={pct}
          suffix="%"
          className="text-base font-bold text-[var(--text-primary)]"
        />
        <span className="text-[10px] font-medium text-[var(--text-secondary)]">ready</span>
      </div>
    </div>
  );
}
