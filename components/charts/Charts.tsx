"use client";

import { useMounted } from "@/lib/client";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  ComposedChart,
} from "recharts";

const TEAL = "#2dd4bf";
const BLUE = "#60a5fa";
const AMBER = "#fbbf24";
const MUTED = "#8b97aa";
const GRID = "rgba(148,163,184,0.14)";

const tooltipStyle = {
  backgroundColor: "rgba(10,16,27,0.96)",
  border: "1px solid rgba(255,255,255,0.1)",
  borderRadius: 12,
  fontSize: 12,
  color: "#e9eef6",
  padding: "8px 12px",
  boxShadow: "0 12px 30px rgba(0,0,0,0.35)",
};

export function WeeklyChart({
  data,
  height = 230,
}: {
  data: { date: string; completed: number; created: number; habitRate: number }[];
  height?: number;
}) {
  const mounted = useMounted();
  if (!mounted) return <div style={{ height }} className="animate-pulse-soft rounded-xl bg-soft/60" />;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -18 }}>
        <defs>
          <linearGradient id="tealFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={TEAL} stopOpacity={0.35} />
            <stop offset="100%" stopColor={TEAL} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 6" stroke={GRID} vertical={false} />
        <XAxis
          dataKey="date"
          tickFormatter={(value: string) => new Date(`${value}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "short" })}
          tick={{ fontSize: 11, fill: MUTED }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis yAxisId="left" tick={{ fontSize: 11, fill: MUTED }} axisLine={false} tickLine={false} allowDecimals={false} />
        <YAxis yAxisId="right" orientation="right" domain={[0, 100]} hide />
        <Tooltip
          contentStyle={tooltipStyle}
          labelFormatter={(label: unknown) => new Date(`${label}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}
          cursor={{ fill: "rgba(148,163,184,0.06)" }}
        />
        <Bar yAxisId="left" dataKey="completed" name="Tasks completed" fill="url(#tealFill)" stroke={TEAL} strokeWidth={1.5} radius={[6, 6, 0, 0]} maxBarSize={28} />
        <Line
          yAxisId="right"
          type="monotone"
          dataKey="habitRate"
          name="Habit consistency %"
          stroke={BLUE}
          strokeWidth={2.5}
          dot={false}
          activeDot={{ r: 4, fill: BLUE }}
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

export function MonthlyChart({
  data,
  height = 230,
}: {
  data: { month: string; taskCompletion: number; habitRate: number }[];
  height?: number;
}) {
  const mounted = useMounted();
  if (!mounted) return <div style={{ height }} className="animate-pulse-soft rounded-xl bg-soft/60" />;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -18 }}>
        <CartesianGrid strokeDasharray="3 6" stroke={GRID} vertical={false} />
        <XAxis
          dataKey="month"
          tickFormatter={(value: string) =>
            new Date(`${value}-01T12:00:00Z`).toLocaleDateString("en-US", { month: "short" })
          }
          tick={{ fontSize: 11, fill: MUTED }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis tick={{ fontSize: 11, fill: MUTED }} axisLine={false} tickLine={false} domain={[0, 100]} />
        <Tooltip
          contentStyle={tooltipStyle}
          cursor={{ fill: "rgba(148,163,184,0.06)" }}
          formatter={(value: unknown, name: unknown) => [`${value}%`, String(name)]}
        />
        <Bar dataKey="taskCompletion" name="Task completion" fill={TEAL} radius={[5, 5, 0, 0]} maxBarSize={22} />
        <Bar dataKey="habitRate" name="Habit consistency" fill={BLUE} radius={[5, 5, 0, 0]} maxBarSize={22} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function CategoryDonut({
  data,
  height = 240,
}: {
  data: { category: string; hours: number; tasks?: number }[];
  height?: number;
}) {
  const mounted = useMounted();
  const total = data.reduce((s, d) => s + d.hours, 0);
  const colors = [TEAL, BLUE, AMBER, "#a78bfa", "#f472b6", "#34d399", "#f87171", "#fbbf24", "#94a3b8"];
  if (!mounted || !total) {
    return <div style={{ height }} className="flex items-center justify-center text-xs text-muted">No time logged yet</div>;
  }
  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Tooltip contentStyle={tooltipStyle} formatter={(value: unknown) => [`${value} h`, ""]} />
        <Pie
          data={data}
          dataKey="hours"
          nameKey="category"
          innerRadius={62}
          outerRadius={92}
          paddingAngle={3}
          cornerRadius={6}
          strokeWidth={0}
        >
          {data.map((entry, index) => (
            <Cell key={entry.category} fill={colors[index % colors.length]} />
          ))}
        </Pie>
        <Legend
          verticalAlign="bottom"
          iconType="circle"
          iconSize={8}
          formatter={(value: string) => <span style={{ color: MUTED, fontSize: 11 }}>{value}</span>}
        />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function HabitHeatmap({
  days,
  weeks = 18,
  cellSize = 13,
}: {
  days: { date: string; ratio: number }[];
  weeks?: number;
  cellSize?: number;
}) {
  const byDate = new Map(days.map((d) => [d.date, d.ratio]));
  const today = new Date();
  const start = new Date(today);
  start.setDate(start.getDate() - (weeks * 7 - 1));
  // Align to Monday.
  const day = start.getDay();
  start.setDate(start.getDate() - ((day + 6) % 7));

  const columns: { date: string; ratio: number }[][] = [];
  const cursor = new Date(start);
  for (let w = 0; w < weeks; w++) {
    const col: { date: string; ratio: number }[] = [];
    for (let d = 0; d < 7; d++) {
      const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}-${String(
        cursor.getDate()
      ).padStart(2, "0")}`;
      col.push({ date: key, ratio: byDate.get(key) ?? -1 });
      cursor.setDate(cursor.getDate() + 1);
    }
    columns.push(col);
  }

  return (
    <div className="flex gap-[3px] overflow-x-auto pb-2 no-scrollbar">
      {columns.map((week, wi) => (
        <div key={wi} className="flex flex-col gap-[3px]">
          {week.map((cell) => {
            const future = cell.date > `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
            const ratio = future ? -1 : cell.ratio;
            const background =
              ratio < 0
                ? "transparent"
                : ratio === 0
                  ? "rgba(148,163,184,0.14)"
                  : ratio < 34
                    ? "rgba(45,212,191,0.25)"
                    : ratio < 67
                      ? "rgba(45,212,191,0.5)"
                      : ratio < 100
                        ? "rgba(45,212,191,0.75)"
                        : "#2dd4bf";
            return (
              <div
                key={cell.date}
                title={ratio < 0 ? "No data" : `${cell.date}: ${ratio}% of habits`}
                style={{ width: cellSize, height: cellSize, background }}
                className="rounded-[3px] transition-transform hover:scale-125"
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}

export function TrendChart({
  data,
  height = 260,
  series,
}: {
  data: Record<string, string | number | null>[];
  height?: number;
  series: { key: string; label: string; color: string }[];
}) {
  const mounted = useMounted();
  if (!mounted) return <div style={{ height }} className="animate-pulse-soft rounded-xl bg-soft/60" />;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -18 }}>
        <CartesianGrid strokeDasharray="3 6" stroke={GRID} vertical={false} />
        <XAxis
          dataKey="date"
          tickFormatter={(value: string) =>
            new Date(`${value}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric" })
          }
          tick={{ fontSize: 11, fill: MUTED }}
          axisLine={false}
          tickLine={false}
          interval="preserveStartEnd"
        />
        <YAxis tick={{ fontSize: 11, fill: MUTED }} axisLine={false} tickLine={false} domain={[0, 5]} />
        <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "rgba(148,163,184,0.06)" }} />
        {series.map((s) => (
          <Line
            key={s.key}
            type="monotone"
            dataKey={s.key}
            name={s.label}
            stroke={s.color}
            strokeWidth={2}
            dot={false}
            connectNulls
          />
        ))}
      </ComposedChart>
    </ResponsiveContainer>
  );
}
