"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Archive,
  ArchiveRestore,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  MoreHorizontal,
  Pencil,
  Plus,
  Repeat,
  Target,
  Trash2,
  Trophy,
} from "lucide-react";
import { apiFetch, cn, useApi, useMounted } from "@/lib/client";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { Progress } from "@/components/ui/Progress";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState, useToast } from "@/components/ui/Toast";
import { HabitHeatmap } from "@/components/charts/Charts";
import { addDays, daysInMonth, formatDate, monthDays, shiftMonth } from "@/lib/dates";
import type { Habit, HabitCompletion } from "@/lib/types";

const EMOJIS = ["✓", "⏰", "☀️", "💪", "🛡️", "🗣️", "🎓", "🚀", "📚", "🥗", "🌙", "🧘", "🏃", "✍️", "💻", "🎯"];
const COLORS = ["#2dd4bf", "#60a5fa", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899", "#84cc16", "#06b6d4"];

export function HabitsView({ today }: { today: string }) {
  const { data: habitsData, loading: habitsLoading, refetch: refetchHabits } = useApi<{ habits: Habit[] }>(
    "/api/habits"
  );
  const { data: compData, loading: compLoading, refetch: refetchCompletions } = useApi<{
    completions: HabitCompletion[];
  }>("/api/habits/completions");

  const mounted = useMounted();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Habit | null>(null);
  const [deleting, setDeleting] = useState<Habit | null>(null);
  const [detail, setDetail] = useState<Habit | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const toast = useToast();

  const habits = habitsData?.habits ?? [];
  const completions = compData?.completions ?? [];
  const activeHabits = habits.filter((h) => !h.archived);
  const visibleHabits = showArchived ? habits : activeHabits;

  const done = useMemo(() => {
    const set = new Set<string>();
    for (const c of completions) set.add(`${c.habitId}:${c.date}`);
    return set;
  }, [completions]);

  const days = monthDays(month);
  const isCurrentMonth = month === today.slice(0, 7);
  const isFutureMonth = month > today.slice(0, 7);
  const elapsedDays = isFutureMonth ? 0 : isCurrentMonth ? Number(today.slice(8, 10)) : days.length;

  const habitById = new Map(habits.map((h) => [h.id, h]));
  const isCountable = (c: HabitCompletion) => {
    const h = habitById.get(c.habitId);
    return Boolean(h && !h.archived && c.date >= h.createdAt.slice(0, 10));
  };

  const monthCompletions = completions.filter((c) => c.date.startsWith(month) && isCountable(c));
  const expectedTotal = days
    .filter((d) => d <= today)
    .reduce((sum, d) => sum + activeHabits.filter((h) => h.createdAt.slice(0, 10) <= d).length, 0);
  const monthRate = expectedTotal > 0 ? Math.round((monthCompletions.length / expectedTotal) * 100) : 0;

  const dailyRates = days.map((date) => {
    const denominator = activeHabits.filter((h) => h.createdAt.slice(0, 10) <= date).length;
    if (denominator === 0) return { date, rate: 0, completed: 0 };
    const completed = activeHabits.filter(
      (h) => h.createdAt.slice(0, 10) <= date && done.has(`${h.id}:${date}`)
    ).length;
    return { date, rate: Math.round((completed / denominator) * 100), completed };
  });

  const perfectDays = dailyRates.filter((d) => d.rate === 100 && activeHabits.length > 0).length;

  const currentStreak = useMemo(() => {
    if (!activeHabits.length) return 0;
    let streak = 0;
    let cursor = today;
    const todayOk = activeHabits.every((h) => done.has(`${h.id}:${today}`));
    if (!todayOk) cursor = addDays(today, -1);
    for (let i = 0; i < 400; i++) {
      if (activeHabits.every((h) => done.has(`${h.id}:${cursor}`))) {
        streak++;
        cursor = addDays(cursor, -1);
      } else break;
    }
    return streak;
  }, [activeHabits, done, today]);

  const longestStreak = useMemo(() => {
    let best = 0;
    let run = 0;
    for (const d of dailyRates) {
      if (activeHabits.length && d.rate === 100) {
        run++;
        best = Math.max(best, run);
      } else {
        run = 0;
      }
    }
    return best;
  }, [dailyRates, activeHabits.length]);

  const habitStats = (habit: Habit) => {
    const created = habit.createdAt.slice(0, 10);
    const expected = days.filter((d) => d <= today && d >= created).length;
    const completed = days.filter((d) => done.has(`${habit.id}:${d}`)).length;
    let streak = 0;
    let cursor = done.has(`${habit.id}:${today}`) ? today : addDays(today, -1);
    for (let i = 0; i < 400; i++) {
      if (done.has(`${habit.id}:${cursor}`)) {
        streak++;
        cursor = addDays(cursor, -1);
      } else break;
    }
    return {
      expected,
      completed,
      rate: expected > 0 ? Math.round((completed / expected) * 100) : 0,
      streak,
      missed: Math.max(0, expected - completed),
    };
  };

  const heatmapDays = useMemo(() => {
    if (!activeHabits.length) return [];
    const earliest = activeHabits.reduce(
      (min, h) => (h.createdAt.slice(0, 10) < min ? h.createdAt.slice(0, 10) : min),
      "9999-12-31"
    );
    return Array.from({ length: 84 }, (_, i) => {
      const date = addDays(today, -(83 - i));
      const denominator = activeHabits.filter((h) => h.createdAt.slice(0, 10) <= date).length;
      if (date < earliest || denominator === 0) return { date, ratio: -1 };
      const completed = activeHabits.filter(
        (h) => h.createdAt.slice(0, 10) <= date && done.has(`${h.id}:${date}`)
      ).length;
      return { date, ratio: Math.round((completed / denominator) * 100) };
    });
  }, [activeHabits, done, today]);

  const hasHeatmapData = heatmapDays.filter((d) => d.ratio >= 0).length >= 14;

  const weekly = useMemo(() => {
    const weeks: { label: string; range: string; rate: number; completed: number; expected: number }[] = [];
    for (let i = 0; i < days.length; i += 7) {
      const slice = days.slice(i, i + 7).filter((d) => d <= today);
      const completed = slice.reduce(
        (sum, d) =>
          sum +
          activeHabits.filter((h) => h.createdAt.slice(0, 10) <= d && done.has(`${h.id}:${d}`)).length,
        0
      );
      const expected = slice.reduce(
        (sum, d) => sum + activeHabits.filter((h) => h.createdAt.slice(0, 10) <= d).length,
        0
      );
      weeks.push({
        label: `Week ${Math.floor(i / 7) + 1}`,
        range: `${formatDate(days[i])} – ${formatDate(days[Math.min(i + 6, days.length - 1)])}`,
        rate: expected > 0 ? Math.round((completed / expected) * 100) : 0,
        completed,
        expected,
      });
    }
    return weeks;
  }, [days, activeHabits, done, today]);

  const toggle = async (habit: Habit, date: string) => {
    const key = `${habit.id}:${date}`;
    setBusy(key);
    try {
      await apiFetch("/api/habits/completions", {
        method: "POST",
        body: JSON.stringify({ habitId: habit.id, date, completed: !done.has(key) }),
      });
      await Promise.all([refetchCompletions(), refetchHabits()]);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not update habit", "error");
    } finally {
      setBusy(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(deleting.id);
    try {
      await apiFetch(`/api/habits/${deleting.id}`, { method: "DELETE" });
      toast("Habit deleted");
      setDeleting(null);
      setDetail(null);
      await refetchHabits();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not delete habit", "error");
    } finally {
      setBusy(null);
    }
  };

  const archiveHabit = async (habit: Habit) => {
    try {
      await apiFetch(`/api/habits/${habit.id}`, {
        method: "PATCH",
        body: JSON.stringify({ archived: !habit.archived }),
      });
      toast(habit.archived ? "Habit restored" : "Habit archived");
      setDetail(null);
      await refetchHabits();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not update habit", "error");
    }
  };

  const loading = habitsLoading || compLoading;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="icon" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Previous month">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <h3 className="min-w-[170px] text-center text-sm font-semibold capitalize">
            {mounted
              ? new Date(`${month}-01T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric" })
              : month}
          </h3>
          <Button variant="secondary" size="icon" onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Next month">
            <ChevronRight className="h-4 w-4" />
          </Button>
          {isCurrentMonth ? (
            <span className="rounded-full border border-teal-500/25 bg-teal-500/10 px-2 py-0.5 text-[10px] font-medium text-accent">
              Current month
            </span>
          ) : (
            <Button variant="ghost" size="sm" onClick={() => setMonth(today.slice(0, 7))}>
              Jump to today
            </Button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => setShowArchived((v) => !v)}>
            <Archive className="h-4 w-4" /> {showArchived ? "Hide archived" : "Archived"}
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> New habit
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={<Repeat className="h-4 w-4" />}
          label="Monthly consistency"
          value={`${monthRate}%`}
          sub={`${monthCompletions.length} of ${expectedTotal} expected check-offs`}
          tone="teal"
        />
        <StatCard
          icon={<Trophy className="h-4 w-4" />}
          label="Perfect days"
          value={`${perfectDays}`}
          sub={`Days with every habit complete`}
          tone="blue"
        />
        <StatCard
          icon={<Flame className="h-4 w-4" />}
          label="Current streak"
          value={`${currentStreak}`}
          sub={`Longest this month: ${longestStreak} days`}
          tone="amber"
        />
        <StatCard
          icon={<Target className="h-4 w-4" />}
          label="Active habits"
          value={`${activeHabits.length}`}
          sub={`${habits.filter((h) => h.archived).length} archived`}
          tone="violet"
        />
      </div>

      {loading ? (
        <Skeleton className="h-96" />
      ) : activeHabits.length === 0 ? (
        <EmptyState
          icon={<Repeat className="h-5 w-5" />}
          title="No active habits"
          description="Create a habit and start building your monthly consistency."
          className="py-16"
          action={
            <Button
              size="sm"
              onClick={() => {
                setEditing(null);
                setModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> Create habit
            </Button>
          }
        />
      ) : (
        <>
          <div className="glass-card overflow-hidden">
            <div className="overflow-x-auto">
              <div className="min-w-[860px]">
                {/* Header */}
                <div className="flex border-b border-line">
                  <div className="sticky left-0 z-20 w-[230px] shrink-0 border-r border-line bg-elevated px-4 py-3">
                    <p className="section-label">Habit</p>
                  </div>
                  <div className="flex flex-1">
                    {days.map((date, i) => {
                      const isToday = date === today;
                      const weekend = [0, 6].includes(new Date(`${date}T12:00:00Z`).getUTCDay());
                      return (
                        <div
                          key={date}
                          className={cn(
                            "flex w-[30px] shrink-0 flex-col items-center border-l border-line/50 py-2 text-[10px]",
                            i % 7 === 0 && "border-l-2 border-l-linestrong",
                            weekend && "bg-soft/40"
                          )}
                        >
                          <span className="font-semibold uppercase text-muted">
                            {new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "narrow" })}
                          </span>
                          <span
                            className={cn(
                              "mt-1 flex h-5 w-5 items-center justify-center rounded-full tabular-nums",
                              isToday && "accent-gradient font-semibold text-white"
                            )}
                          >
                            {Number(date.slice(8, 10))}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Rows */}
                {visibleHabits.map((habit) => {
                  const stats = habitStats(habit);
                  return (
                    <div key={habit.id} className="flex border-b border-line/60 last:border-b-0">
                      <div className="sticky left-0 z-20 flex w-[230px] shrink-0 items-center gap-2 border-r border-line bg-elevated px-3 py-2">
                        <button
                          onClick={() => setDetail(habit)}
                          className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-1 py-0.5 text-left transition-colors hover:bg-soft focus-ring"
                        >
                          <span className="text-base">{habit.icon}</span>
                          <span className="min-w-0">
                            <span
                              title={habit.name}
                              className={cn("block truncate text-xs font-medium", habit.archived && "text-muted line-through")}
                            >
                              {habit.name}
                            </span>
                            <span className="block text-[10px] text-muted">
                              {stats.rate}% · {stats.streak}d streak
                            </span>
                          </span>
                        </button>
                      </div>
                      <div className="flex flex-1">
                        {days.map((date, i) => {
                          const checked = done.has(`${habit.id}:${date}`);
                          const disabled = date > today;
                          return (
                            <div
                              key={date}
                              className={cn(
                                "flex w-[30px] shrink-0 items-center justify-center border-l border-line/50 py-2",
                                i % 7 === 0 && "border-l-2 border-l-linestrong"
                              )}
                            >
                              <button
                                onClick={() => !disabled && toggle(habit, date)}
                                disabled={disabled || busy === `${habit.id}:${date}`}
                                aria-label={`${habit.name} on ${date}: ${checked ? "completed" : "not completed"}`}
                                className={cn(
                                  "flex h-5 w-5 items-center justify-center rounded-md border transition-all",
                                  checked
                                    ? "border-transparent text-white"
                                    : "border-linestrong bg-soft hover:border-teal-500/50",
                                  disabled && "cursor-not-allowed opacity-30"
                                )}
                                style={checked ? { backgroundColor: habit.color } : undefined}
                              >
                                {checked && <Check className="h-3 w-3" strokeWidth={3} />}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}

                {/* Daily completion row */}
                <div className="flex bg-soft/30">
                  <div className="sticky left-0 z-20 w-[230px] shrink-0 border-r border-line bg-elevated px-4 py-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">Daily completion</p>
                  </div>
                  <div className="flex flex-1">
                    {dailyRates.map((d, i) => (
                      <div
                        key={d.date}
                        className={cn(
                          "flex w-[30px] shrink-0 flex-col items-center justify-center border-l border-line/50 py-1.5",
                          i % 7 === 0 && "border-l-2 border-l-linestrong"
                        )}
                      >
                        <span
                          className={cn(
                            "text-[9px] font-semibold tabular-nums",
                            d.rate === 100 ? "text-accent" : d.rate >= 50 ? "text-ink" : "text-muted"
                          )}
                        >
                          {d.rate}
                        </span>
                        <div className="mt-0.5 h-0.5 w-4 overflow-hidden rounded-full bg-line">
                          <div
                            className="h-full rounded-full accent-gradient"
                            style={{ width: `${d.rate}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-12">
            <section className="glass-card p-5 lg:col-span-5">
              <h3 className="text-sm font-semibold">Weekly sections</h3>
              <p className="mt-0.5 text-xs text-muted">Completion rate for each week of the month.</p>
              <div className="mt-4 space-y-3">
                {weekly.map((w) => (
                  <div key={w.label}>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium text-ink">{w.label}</span>
                      <span className="text-muted">{w.range}</span>
                      <span className="tabular-nums text-ink">{w.rate}%</span>
                    </div>
                    <Progress value={w.rate} size="sm" className="mt-1.5" />
                  </div>
                ))}
              </div>
            </section>

            <section className="glass-card p-5 lg:col-span-7">
              <h3 className="text-sm font-semibold">Consistency heatmap</h3>
              <p className="mt-0.5 text-xs text-muted">Last 12 weeks. Darker means more habits completed.</p>
              <div className="mt-4">
                {hasHeatmapData ? (
                  <HabitHeatmap days={heatmapDays} weeks={12} cellSize={14} />
                ) : (
                  <p className="py-8 text-center text-xs text-muted">
                    Your heatmap fills in as you track habits over the coming weeks.
                  </p>
                )}
              </div>
              <div className="mt-3 flex items-center gap-1.5 text-[10px] text-muted">
                Less
                {[0, 25, 50, 75, 100].map((v) => (
                  <span
                    key={v}
                    className="h-3 w-3 rounded-[3px]"
                    style={{
                      background:
                        v === 0
                          ? "rgba(148,163,184,0.14)"
                          : `rgba(45,212,191,${0.25 + v / 200})`,
                    }}
                  />
                ))}
                More
              </div>
            </section>
          </div>
        </>
      )}

      <HabitModal
        open={modalOpen}
        habit={editing}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        onSaved={() => {
          setModalOpen(false);
          setEditing(null);
          refetchHabits();
        }}
      />

      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete habit"
        description="All completion history for this habit will be removed."
        size="sm"
      >
        <p className="text-sm text-muted">
          Delete <span className="font-medium text-ink">{deleting?.name}</span>?
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setDeleting(null)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={confirmDelete} loading={Boolean(deleting && busy === deleting.id)}>
            Delete habit
          </Button>
        </div>
      </Modal>

      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail?.name ?? "Habit"}
        description={detail ? `Target ${detail.targetPerWeek} days per week` : undefined}
        size="sm"
      >
        {detail && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl border border-line bg-soft/50 p-3 text-center">
                <p className="text-lg font-semibold tabular-nums">{habitStats(detail).rate}%</p>
                <p className="text-[10px] uppercase tracking-wide text-muted">This month</p>
              </div>
              <div className="rounded-xl border border-line bg-soft/50 p-3 text-center">
                <p className="text-lg font-semibold tabular-nums">{habitStats(detail).streak}</p>
                <p className="text-[10px] uppercase tracking-wide text-muted">Day streak</p>
              </div>
              <div className="rounded-xl border border-line bg-soft/50 p-3 text-center">
                <p className="text-lg font-semibold tabular-nums">{habitStats(detail).missed}</p>
                <p className="text-[10px] uppercase tracking-wide text-muted">Missed days</p>
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() => {
                  setEditing(detail);
                  setModalOpen(true);
                  setDetail(null);
                }}
              >
                <Pencil className="h-4 w-4" /> Edit
              </Button>
              <Button variant="ghost" className="flex-1" onClick={() => archiveHabit(detail)}>
                {detail.archived ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
                {detail.archived ? "Restore" : "Archive"}
              </Button>
              <Button variant="danger" size="icon" onClick={() => setDeleting(detail)} aria-label="Delete habit">
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  sub,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
  tone: "teal" | "blue" | "amber" | "violet";
}) {
  const tones = {
    teal: "bg-teal-500/10 text-accent",
    blue: "bg-blue-500/10 text-accent-blue",
    amber: "bg-amber-500/10 text-accent-amber",
    violet: "bg-violet-500/10 text-violet-300",
  };
  return (
    <div className="glass-card p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted">{label}</span>
        <span className={cn("flex h-7 w-7 items-center justify-center rounded-lg", tones[tone])}>{icon}</span>
      </div>
      <p className="mt-2 text-2xl font-semibold tabular-nums">{value}</p>
      <p className="mt-0.5 text-[11px] text-muted">{sub}</p>
    </div>
  );
}

function HabitModal({
  open,
  habit,
  onClose,
  onSaved,
}: {
  open: boolean;
  habit: Habit | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = Boolean(habit?.id);
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("✓");
  const [color, setColor] = useState(COLORS[0]);
  const [target, setTarget] = useState("7");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  const reset = (h: Habit | null) => {
    setName(h?.name ?? "");
    setIcon(h?.icon ?? "✓");
    setColor(h?.color ?? COLORS[0]);
    setTarget(String(h?.targetPerWeek ?? 7));
    setError(null);
  };

  useEffect(() => {
    if (open) reset(habit);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, habit]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Habit name is required");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await apiFetch(isEdit ? `/api/habits/${habit!.id}` : "/api/habits", {
        method: isEdit ? "PATCH" : "POST",
        body: JSON.stringify({
          name: name.trim(),
          icon,
          color,
          targetPerWeek: Number(target) || 7,
        }),
      });
      toast(isEdit ? "Habit updated" : "Habit created");
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save habit");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? "Edit habit" : "New habit"}
      description={isEdit ? "Adjust the name, icon or weekly target." : "Pick something small and repeatable."}
    >
      <form onSubmit={submit} className="space-y-4">
        <Input
          label="Habit name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Read 20 pages"
          autoFocus
        />
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-muted">Icon</label>
            <div className="flex flex-wrap gap-1.5">
              {EMOJIS.map((e) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => setIcon(e)}
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-lg border text-sm transition-all",
                    icon === e
                      ? "border-teal-500/50 bg-teal-500/10"
                      : "border-line bg-soft hover:border-linestrong"
                  )}
                >
                  {e}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-muted">Color</label>
            <div className="flex flex-wrap gap-2">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={cn(
                    "h-8 w-8 rounded-full border-2 transition-transform hover:scale-110",
                    color === c ? "border-white/70" : "border-transparent"
                  )}
                  style={{ backgroundColor: c }}
                  aria-label={`Color ${c}`}
                />
              ))}
            </div>
          </div>
        </div>
        <Select label="Weekly target" value={target} onChange={(e) => setTarget(e.target.value)}>
          {[1, 2, 3, 4, 5, 6, 7].map((n) => (
            <option key={n} value={n}>
              {n} {n === 1 ? "day" : "days"} per week
            </option>
          ))}
        </Select>
        {error && (
          <p className="rounded-lg border border-red-500/25 bg-red-500/10 px-3 py-2 text-xs text-red-300" role="alert">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {isEdit ? "Save changes" : "Create habit"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
