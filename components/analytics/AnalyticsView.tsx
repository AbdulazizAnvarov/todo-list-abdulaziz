"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Clock,
  Flame,
  Gauge,
  Repeat,
  Target,
  TrendingUp,
} from "lucide-react";
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { apiFetch, cn } from "@/lib/client";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Field";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/Toast";
import { CategoryDonut, HabitHeatmap, TrendChart } from "@/components/charts/Charts";
import { TASK_CATEGORIES } from "@/lib/types";
import type { AnalyticsPayload } from "@/lib/analytics";

const PRESETS = [
  { key: "week", label: "This week" },
  { key: "month", label: "This month" },
  { key: "7d", label: "7 days" },
  { key: "30d", label: "30 days" },
  { key: "90d", label: "90 days" },
  { key: "year", label: "This year" },
  { key: "12m", label: "12 months" },
];

export function AnalyticsView() {
  const [preset, setPreset] = useState("30d");
  const [category, setCategory] = useState("");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (customFrom && customTo) {
        params.set("from", customFrom);
        params.set("to", customTo);
      } else {
        params.set("preset", preset);
      }
      if (category) params.set("category", category);
      const result = await apiFetch<{ analytics: AnalyticsPayload }>(`/api/analytics?${params.toString()}`);
      setData(result.analytics);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load analytics");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset, category, customFrom, customTo]);

  const kpis = data?.kpis;
  const hasData = kpis ? kpis.tasksCompleted + kpis.totalCompletions > 0 : false;

  return (
    <div className="space-y-5">
      <div className="glass-card flex flex-col gap-3 p-3 lg:flex-row lg:items-center">
        <div className="flex flex-1 flex-wrap gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p.key}
              onClick={() => {
                setPreset(p.key);
                setCustomFrom("");
                setCustomTo("");
              }}
              className={cn(
                "whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-all",
                preset === p.key && !customFrom
                  ? "border-teal-500/30 bg-teal-500/10 text-accent"
                  : "border-transparent text-muted hover:bg-soft hover:text-ink"
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={customFrom}
            onChange={(e) => {
              setCustomFrom(e.target.value);
              if (e.target.value) setCustomTo(customTo || new Date().toISOString().slice(0, 10));
            }}
            className="field w-32"
            aria-label="From date"
          />
          <span className="text-xs text-muted">to</span>
          <input
            type="date"
            value={customTo}
            onChange={(e) => setCustomTo(e.target.value)}
            className="field w-32"
            aria-label="To date"
          />
          <Select value={category} onChange={(e) => setCategory(e.target.value)} className="w-40">
            <option value="">All categories</option>
            {TASK_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
          <Button variant="ghost" size="sm" onClick={load}>
            Refresh
          </Button>
        </div>
      </div>

      {loading ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-36" />
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Skeleton className="h-72" />
            <Skeleton className="h-72" />
          </div>
        </>
      ) : error || !data || !kpis ? (
        <EmptyState
          icon={<AlertTriangle className="h-5 w-5" />}
          title="Analytics unavailable"
          description={error ?? "Could not compute analytics."}
          action={<Button onClick={load}>Try again</Button>}
        />
      ) : !hasData && kpis.tasksCreated === 0 ? (
        <EmptyState
          icon={<BarChart3 className="h-5 w-5" />}
          title="Not enough data yet"
          description="Complete tasks and habits to unlock your analytics."
          className="py-16"
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi icon={<CheckCircle2 className="h-4 w-4" />} label="Weekly completion" value={`${kpis.weeklyCompletionRate}%`} sub="Tasks completed vs. due" tone="teal" />
            <Kpi icon={<BarChart3 className="h-4 w-4" />} label="Monthly completion" value={`${kpis.monthlyCompletionRate}%`} sub="This calendar month" tone="blue" />
            <Kpi icon={<Gauge className="h-4 w-4" />} label="Productivity score" value={`${kpis.overallProductivity}`} sub="Tasks · habits · goals · wellness" tone="violet" suffix="/100" />
            <Kpi icon={<Repeat className="h-4 w-4" />} label="Habit consistency" value={`${kpis.habitConsistency}%`} sub={`${kpis.totalCompletions} check-offs in range`} tone="amber" />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi icon={<Flame className="h-4 w-4" />} label="Current streak" value={`${kpis.currentStreak}`} sub={`Longest: ${kpis.longestStreak} days`} tone="amber" />
            <Kpi icon={<Target className="h-4 w-4" />} label="Goal achievement" value={`${kpis.goalAchievementRate}%`} sub="Completed goals" tone="teal" />
            <Kpi icon={<AlertTriangle className="h-4 w-4" />} label="Overdue tasks" value={`${kpis.overdueTasks}`} sub="Open and past due" tone="red" />
            <Kpi icon={<Clock className="h-4 w-4" />} label="Focus time" value={`${kpis.focusHours}h`} sub={`${kpis.tasksCompleted} tasks completed`} tone="blue" />
          </div>

          <div className="grid gap-4 lg:grid-cols-12">
            <section className="glass-card p-5 lg:col-span-7">
              <h3 className="text-sm font-semibold">Task completion</h3>
              <p className="mt-0.5 text-xs text-muted">Completed tasks and daily completion rate.</p>
              <div className="mt-3">
                <DailyChart data={data.daily} />
              </div>
            </section>
            <section className="glass-card p-5 lg:col-span-5">
              <h3 className="text-sm font-semibold">Time by category</h3>
              <p className="mt-0.5 text-xs text-muted">Logged hours for completed tasks.</p>
              <div className="mt-3">
                {data.categoryTime.length ? (
                  <CategoryDonut data={data.categoryTime} height={260} />
                ) : (
                  <div className="flex h-[260px] items-center justify-center text-xs text-muted">
                    Log actual hours on tasks to see the split.
                  </div>
                )}
              </div>
            </section>
          </div>

          <div className="grid gap-4 lg:grid-cols-12">
            <section className="glass-card p-5 lg:col-span-7">
              <h3 className="text-sm font-semibold">Weekly trend</h3>
              <p className="mt-0.5 text-xs text-muted">Completed tasks and habit consistency per week.</p>
              <div className="mt-4 space-y-3">
                {data.weeklyTrend.map((w) => (
                  <div key={w.week}>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium text-ink">
                        {new Date(`${w.week}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                      </span>
                      <span className="text-muted">
                        {w.completed} completed · {w.habitRate}% habits
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-soft">
                      <div
                        className="h-full rounded-full accent-gradient transition-all duration-700"
                        style={{ width: `${Math.min(100, w.habitRate)}%` }}
                      />
                    </div>
                  </div>
                ))}
                {data.weeklyTrend.length === 0 && <p className="py-6 text-center text-xs text-muted">No weekly data.</p>}
              </div>
            </section>

            <section className="glass-card p-5 lg:col-span-5">
              <h3 className="text-sm font-semibold">Habit heatmap</h3>
              <p className="mt-0.5 text-xs text-muted">Daily share of habits completed in range.</p>
              <div className="mt-4">
                <HabitHeatmap days={data.heatmap} weeks={Math.min(18, Math.ceil(data.heatmap.length / 7))} cellSize={13} />
              </div>
              <div className="mt-4 space-y-3">
                {data.habitStats.slice(0, 5).map((h) => (
                  <div key={h.habit.id}>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="truncate font-medium text-ink">
                        {h.habit.icon} {h.habit.name}
                      </span>
                      <span className="text-muted">
                        {h.rate}% · {h.streak}d streak
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-soft">
                      <div
                        className="h-full rounded-full transition-all duration-700"
                        style={{ width: `${h.rate}%`, backgroundColor: h.habit.color }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <div className="grid gap-4 lg:grid-cols-12">
            <section className="glass-card p-5 lg:col-span-7">
              <h3 className="text-sm font-semibold">Wellness trend</h3>
              <p className="mt-0.5 text-xs text-muted">Mood, energy and stress from your check-ins.</p>
              <div className="mt-3">
                {data.wellnessTrend.some((w) => w.mood !== null || w.energy !== null) ? (
                  <TrendChart
                    data={data.wellnessTrend.map((w) => ({
                      date: w.date,
                      mood: w.mood,
                      energy: w.energy,
                      stress: w.stress,
                    }))}
                    series={[
                      { key: "mood", label: "Mood", color: "#2dd4bf" },
                      { key: "energy", label: "Energy", color: "#60a5fa" },
                      { key: "stress", label: "Stress", color: "#f87171" },
                    ]}
                  />
                ) : (
                  <p className="py-10 text-center text-xs text-muted">No wellness check-ins in this range.</p>
                )}
              </div>
            </section>

            <section className="glass-card p-5 lg:col-span-5">
              <h3 className="text-sm font-semibold">Goal progress</h3>
              <p className="mt-0.5 text-xs text-muted">Your goals and how far they have come.</p>
              <div className="mt-4 space-y-3">
                {data.goalProgress.length === 0 && (
                  <p className="py-6 text-center text-xs text-muted">No goals created yet.</p>
                )}
                {data.goalProgress.map((g) => (
                  <div key={g.id}>
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="truncate font-medium text-ink">{g.title}</span>
                      <span className="text-muted">{g.progress}%</span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-soft">
                      <div
                        className="h-full rounded-full accent-gradient transition-all duration-700"
                        style={{ width: `${g.progress}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4 border-t border-line pt-3 text-[11px] text-muted">
                <span className="font-medium text-ink">{kpis.goalAchievementRate}%</span> of all goals completed
              </div>
            </section>
          </div>

          <section className="glass-card overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4">
              <div>
                <h3 className="text-sm font-semibold">Habit performance</h3>
                <p className="mt-0.5 text-xs text-muted">Consistency, streaks and missed days per habit.</p>
              </div>
              <TrendingUp className="h-4 w-4 text-muted" />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead className="border-y border-line bg-soft/40 text-[10px] uppercase tracking-wider text-muted">
                  <tr>
                    <th className="px-5 py-2.5 font-medium">Habit</th>
                    <th className="px-4 py-2.5 font-medium">Completion</th>
                    <th className="px-4 py-2.5 font-medium">Streak</th>
                    <th className="px-4 py-2.5 font-medium">Best</th>
                    <th className="px-4 py-2.5 font-medium">Missed</th>
                    <th className="px-5 py-2.5 font-medium">Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.habitStats.map((h) => (
                    <tr key={h.habit.id} className="transition-colors hover:bg-soft/30">
                      <td className="px-5 py-3">
                        <span className="mr-2">{h.habit.icon}</span>
                        <span className="font-medium text-ink">{h.habit.name}</span>
                      </td>
                      <td className="px-4 py-3 tabular-nums text-muted">
                        {h.completed}/{h.expected}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-accent-amber">{h.streak} days</td>
                      <td className="px-4 py-3 tabular-nums text-muted">{h.longest} days</td>
                      <td className="px-4 py-3 tabular-nums text-red-300">{h.missed}</td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-24 overflow-hidden rounded-full bg-soft">
                            <div className="h-full rounded-full" style={{ width: `${h.rate}%`, backgroundColor: h.habit.color }} />
                          </div>
                          <span className="tabular-nums text-ink">{h.rate}%</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function Kpi({
  icon,
  label,
  value,
  sub,
  tone,
  suffix,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
  tone: "teal" | "blue" | "amber" | "violet" | "red";
  suffix?: string;
}) {
  const tones = {
    teal: "bg-teal-500/10 text-accent",
    blue: "bg-blue-500/10 text-accent-blue",
    amber: "bg-amber-500/10 text-accent-amber",
    violet: "bg-violet-500/10 text-violet-300",
    red: "bg-red-500/10 text-red-300",
  };
  return (
    <div className="glass-card p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted">{label}</span>
        <span className={cn("flex h-7 w-7 items-center justify-center rounded-lg", tones[tone])}>{icon}</span>
      </div>
      <p className="mt-2 text-2xl font-semibold tabular-nums">
        {value}
        {suffix && <span className="text-sm font-normal text-muted">{suffix}</span>}
      </p>
      <p className="mt-0.5 text-[11px] text-muted">{sub}</p>
    </div>
  );
}

function DailyChart({ data }: { data: AnalyticsPayload["daily"] }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return <div className="h-[260px] animate-pulse-soft rounded-xl bg-soft/60" />;
  return (
    <ResponsiveContainer width="100%" height={260}>
      <ComposedChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -18 }}>
        <CartesianGrid strokeDasharray="3 6" stroke="rgba(148,163,184,0.14)" vertical={false} />
        <XAxis
          dataKey="date"
          tickFormatter={(v: string) => new Date(`${v}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
          tick={{ fontSize: 10, fill: "#8b97aa" }}
          axisLine={false}
          tickLine={false}
          interval="preserveStartEnd"
        />
        <YAxis yAxisId="left" tick={{ fontSize: 10, fill: "#8b97aa" }} axisLine={false} tickLine={false} allowDecimals={false} />
        <YAxis yAxisId="right" orientation="right" domain={[0, 100]} hide />
        <Tooltip
          contentStyle={{
            backgroundColor: "rgba(10,16,27,0.96)",
            border: "1px solid rgba(255,255,255,0.1)",
            borderRadius: 12,
            fontSize: 12,
            color: "#e9eef6",
          }}
          cursor={{ fill: "rgba(148,163,184,0.06)" }}
        />
        <Bar yAxisId="left" dataKey="completed" name="Completed" fill="#2dd4bf" radius={[5, 5, 0, 0]} maxBarSize={20} />
        <Line
          yAxisId="right"
          type="monotone"
          dataKey="rate"
          name="Completion rate %"
          stroke="#60a5fa"
          strokeWidth={2}
          dot={false}
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
