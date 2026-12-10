"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Circle,
  Flame,
  Footprints,
  Plus,
  Repeat,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  Zap,
} from "lucide-react";
import { apiFetch, cn, useApi, useMounted } from "@/lib/client";
import { Badge, priorityTone } from "@/components/ui/Badge";
import { Progress } from "@/components/ui/Progress";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState, useToast } from "@/components/ui/Toast";
import { Button } from "@/components/ui/Button";
import { MonthlyChart, WeeklyChart } from "@/components/charts/Charts";
import { formatDateTime, formatDate, greetingFor, relativeTime } from "@/lib/dates";
import type { DashboardPayload, Task } from "@/lib/types";

type Payload = { dashboard: DashboardPayload; today: string };

export function DashboardView({ userName }: { userName: string }) {
  const { data, loading, error, refetch } = useApi<Payload>("/api/dashboard");
  const mounted = useMounted();
  const toast = useToast();
  const [busyTask, setBusyTask] = useState<string | null>(null);
  const [busyHabit, setBusyHabit] = useState<string | null>(null);

  const dateLabel = mounted
    ? new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" }).format(new Date())
    : "Today";
  const greeting = mounted ? greetingFor(new Date().getHours()) : "Good morning";
  const firstName = userName.split(" ")[0] || userName;

  const completeTask = async (task: Task) => {
    setBusyTask(task.id);
    try {
      await apiFetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: task.status === "completed" ? "in_progress" : "completed" }),
      });
      toast(task.status === "completed" ? "Task reopened" : "Task completed");
      await refetch();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not update task", "error");
    } finally {
      setBusyTask(null);
    }
  };

  const toggleHabit = async (habitId: string, done: boolean, today: string) => {
    setBusyHabit(habitId);
    try {
      await apiFetch("/api/habits/completions", {
        method: "POST",
        body: JSON.stringify({ habitId, date: today, completed: !done }),
      });
      toast(done ? "Habit unchecked" : "Habit completed");
      await refetch();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not update habit", "error");
    } finally {
      setBusyHabit(null);
    }
  };

  if (loading) return <DashboardSkeleton />;

  if (error || !data) {
    return (
      <EmptyState
        icon={<AlertCircle className="h-5 w-5" />}
        title="Could not load your dashboard"
        description={error ?? "Something went wrong while loading your data."}
        action={<Button onClick={() => refetch()}>Try again</Button>}
      />
    );
  }

  const { dashboard, today } = data;
  const { stats } = dashboard;
  const hasWeekData = dashboard.weeklyPerformance.some((d) => d.completed > 0 || d.habitRate > 0);
  const hasMonthData = dashboard.monthlyProgress.some((d) => d.taskCompletion > 0 || d.habitRate > 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted">{dateLabel}</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            {greeting}, <span className="gradient-text">{firstName}</span>
          </h2>
          <p className="mt-1 text-sm text-muted">
            {stats.pendingTasks} open tasks · {stats.overdueTasks > 0 ? `${stats.overdueTasks} overdue` : "nothing overdue"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/tasks?new=1">
            <Button variant="secondary">
              <Plus className="h-4 w-4" /> New task
            </Button>
          </Link>
          <Link href="/assistant">
            <Button>
              <Sparkles className="h-4 w-4" /> Ask AI
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          icon={<CheckCircle2 className="h-4 w-4" />}
          label="Tasks completed"
          value={`${stats.completedTasks}/${stats.totalTasks}`}
          sub={`${stats.pendingTasks} pending · ${stats.overdueTasks} overdue`}
          tone="teal"
          progress={stats.completionRate}
          footer={`${stats.completionRate}% overall completion`}
        />
        <KpiCard
          icon={<Flame className="h-4 w-4" />}
          label="Habit streak"
          value={`${stats.currentStreak}`}
          sub={`Longest streak: ${stats.longestStreak} days`}
          tone="amber"
          progress={Math.min(100, stats.currentStreak * 10)}
          footer="Days at 80%+ habit completion"
        />
        <KpiCard
          icon={<Repeat className="h-4 w-4" />}
          label="Monthly consistency"
          value={`${stats.monthlyHabitConsistency}%`}
          sub={`${dashboard.habitOverview.todayCompleted}/${dashboard.habitOverview.todayTotal} habits today`}
          tone="blue"
          progress={stats.monthlyHabitConsistency}
          footer="Completions vs. expected this month"
        />
        <KpiCard
          icon={<Zap className="h-4 w-4" />}
          label="Weekly productivity"
          value={`${stats.weeklyProductivityScore}`}
          sub="Weighted score, last 7 days"
          tone="violet"
          progress={stats.weeklyProductivityScore}
          footer="Tasks · habits · goals · wellness"
          suffix="/100"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <section className="glass-card p-5 lg:col-span-7">
          <SectionHeader
            title="Today's priorities"
            subtitle="Due today and overdue"
            action={
              <Link href="/tasks?view=today" className="flex items-center gap-1 text-xs font-medium text-accent hover:underline">
                View all <ArrowUpRight className="h-3 w-3" />
              </Link>
            }
          />
          <div className="mt-4 space-y-2">
            {dashboard.todayPriorities.length === 0 && (
              <EmptyState
                icon={<CheckCircle2 className="h-5 w-5" />}
                title="Nothing due today"
                description="Add a task or enjoy the clear schedule."
                className="py-8"
                action={
                  <Link href="/tasks?new=1">
                    <Button size="sm" variant="secondary">
                      <Plus className="h-3 w-3" /> Add task
                    </Button>
                  </Link>
                }
              />
            )}
            {dashboard.todayPriorities.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                busy={busyTask === task.id}
                onToggle={() => completeTask(task)}
                showDue
              />
            ))}
          </div>
        </section>

        <section className="glass-card p-5 lg:col-span-5">
          <SectionHeader
            title="Upcoming deadlines"
            subtitle="Next tasks on the calendar"
            action={
              <Link href="/tasks?view=upcoming" className="flex items-center gap-1 text-xs font-medium text-accent hover:underline">
                Calendar <ArrowUpRight className="h-3 w-3" />
              </Link>
            }
          />
          <div className="mt-4 space-y-2">
            {dashboard.upcomingDeadlines.length === 0 && (
              <EmptyState
                icon={<CalendarDays className="h-5 w-5" />}
                title="No upcoming deadlines"
                description="Tasks with a future due date will appear here."
                className="py-8"
              />
            )}
            {dashboard.upcomingDeadlines.map((task) => (
              <Link
                key={task.id}
                href="/tasks"
                className="flex items-center gap-3 rounded-xl border border-transparent px-2 py-2 transition-colors hover:border-line hover:bg-soft/60"
              >
                <div className="flex w-11 shrink-0 flex-col items-center rounded-lg border border-line bg-soft px-1 py-1.5">
                  <span className="text-[9px] font-semibold uppercase text-muted">
                    {new Date(`${task.dueDate}T12:00:00Z`).toLocaleDateString("en-US", { month: "short" })}
                  </span>
                  <span className="text-sm font-semibold tabular-nums text-ink">
                    {new Date(`${task.dueDate}T12:00:00Z`).getUTCDate()}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">{task.title}</p>
                  <p className="truncate text-xs text-muted">{task.category}</p>
                </div>
                <Badge tone={priorityTone(task.priority)}>{task.priority}</Badge>
              </Link>
            ))}
          </div>
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <section className="glass-card p-5 lg:col-span-7">
          <SectionHeader
            title="Weekly performance"
            subtitle="Completed tasks and habit consistency"
            action={
              <div className="flex items-center gap-4 text-[11px] text-muted">
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-teal-bright" /> Tasks
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-blue-bright" /> Habit %
                </span>
              </div>
            }
          />
          <div className="mt-3">
            {hasWeekData ? (
              <WeeklyChart data={dashboard.weeklyPerformance} />
            ) : (
              <ChartEmpty text="Complete a task or habit to see your week." />
            )}
          </div>
        </section>

        <section className="glass-card p-5 lg:col-span-5">
          <SectionHeader
            title="Habit completion"
            subtitle="Today's check-off and 7-day consistency"
            action={
              <Link href="/habits" className="flex items-center gap-1 text-xs font-medium text-accent hover:underline">
                Manage <ArrowUpRight className="h-3 w-3" />
              </Link>
            }
          />
          <div className="mt-4 space-y-3">
            {dashboard.habitOverview.habits.length === 0 && (
              <EmptyState
                icon={<Repeat className="h-5 w-5" />}
                title="No habits yet"
                description="Create your first habit to start tracking consistency."
                className="py-8"
                action={
                  <Link href="/habits">
                    <Button size="sm" variant="secondary">Create habit</Button>
                  </Link>
                }
              />
            )}
            {dashboard.habitOverview.habits.slice(0, 6).map((habit) => (
              <div key={habit.id} className="flex items-center gap-3">
                <input
                  type="checkbox"
                  className="check"
                  checked={habit.todayDone}
                  disabled={busyHabit === habit.id}
                  onChange={() => toggleHabit(habit.id, habit.todayDone, today)}
                  aria-label={`Mark ${habit.name} as complete`}
                />
                <span className="text-base leading-none">{habit.icon}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-medium text-ink">{habit.name}</p>
                    <span className="text-[11px] tabular-nums text-muted">{habit.weekRate}%</span>
                  </div>
                  <Progress value={habit.weekRate} size="sm" className="mt-1.5" />
                </div>
              </div>
            ))}
            <div className="flex items-center justify-between border-t border-line pt-3 text-xs text-muted">
              <span>This week</span>
              <span className="font-medium text-ink">{dashboard.habitOverview.weekRate}% consistency</span>
            </div>
          </div>
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <section className="glass-card p-5 lg:col-span-7">
          <SectionHeader title="Monthly progress" subtitle="Task completion and habit consistency" />
          <div className="mt-3">
            {hasMonthData ? (
              <MonthlyChart data={dashboard.monthlyProgress} />
            ) : (
              <ChartEmpty text="Your monthly trend will appear after your first completed task." />
            )}
          </div>
        </section>

        <section className="glass-card p-5 lg:col-span-5">
          <SectionHeader
            title="Goal achievement"
            subtitle={`${dashboard.goalOverview.completedCount} of ${dashboard.goalOverview.totalCount} goals completed`}
            action={
              <Link href="/goals" className="flex items-center gap-1 text-xs font-medium text-accent hover:underline">
                All goals <ArrowUpRight className="h-3 w-3" />
              </Link>
            }
          />
          <div className="mt-4 flex items-center gap-5">
            <Ring value={dashboard.goalOverview.avgProgress} size={104} stroke={9} />
            <div className="flex-1">
              <p className="text-xs text-muted">Average progress</p>
              <p className="text-2xl font-semibold tabular-nums">{dashboard.goalOverview.avgProgress}%</p>
              <p className="mt-1 text-xs text-muted">{dashboard.goalOverview.active.length} active goals</p>
            </div>
          </div>
          <div className="mt-4 space-y-3">
            {dashboard.goalOverview.active.slice(0, 3).map((goal) => {
              const pct = goal.targetValue > 0 ? Math.min(100, Math.round((goal.currentValue / goal.targetValue) * 100)) : 0;
              return (
                <div key={goal.id}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-medium text-ink">{goal.title}</p>
                    <span className="text-[11px] tabular-nums text-muted">{pct}%</span>
                  </div>
                  <Progress value={pct} size="sm" className="mt-1.5" />
                </div>
              );
            })}
            {dashboard.goalOverview.active.length === 0 && (
              <p className="py-4 text-center text-xs text-muted">Set a goal to start tracking progress.</p>
            )}
          </div>
        </section>
      </div>

      <section className="glass-card p-5">
        <SectionHeader title="Recent activity" subtitle="What changed across your workspace" />
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {dashboard.recentActivity.length === 0 && (
            <p className="col-span-full py-6 text-center text-sm text-muted">
              Activity will appear as you work on tasks, habits and goals.
            </p>
          )}
          {dashboard.recentActivity.map((item) => (
            <div key={item.id} className="flex items-center gap-3 rounded-xl border border-transparent px-2 py-2 hover:bg-soft/50">
              <span
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-card",
                  item.type === "task" && "text-accent",
                  item.type === "habit" && "text-accent-amber",
                  item.type === "goal" && "text-accent-blue",
                  item.type === "checkin" && "text-violet-300"
                )}
              >
                {item.type === "task" && <CheckCircle2 className="h-4 w-4" />}
                {item.type === "habit" && <Repeat className="h-4 w-4" />}
                {item.type === "goal" && <Target className="h-4 w-4" />}
                {item.type === "checkin" && <Footprints className="h-4 w-4" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-ink">{item.title}</p>
                <p className="truncate text-[11px] text-muted">{item.detail}</p>
              </div>
              <span className="shrink-0 text-[11px] text-muted">{relativeTime(item.at)}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function KpiCard({
  icon,
  label,
  value,
  sub,
  tone,
  progress,
  footer,
  suffix,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
  tone: "teal" | "amber" | "blue" | "violet";
  progress: number;
  footer: string;
  suffix?: string;
}) {
  const tones = {
    teal: "bg-teal-500/10 text-accent border-teal-500/20",
    amber: "bg-amber-500/10 text-accent-amber border-amber-500/20",
    blue: "bg-blue-500/10 text-accent-blue border-blue-500/20",
    violet: "bg-violet-500/10 text-violet-300 border-violet-500/20",
  };
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="glass-card glass-card-hover p-5"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-muted">{label}</span>
        <span className={cn("flex h-7 w-7 items-center justify-center rounded-lg border", tones[tone])}>{icon}</span>
      </div>
      <div className="mt-3 flex items-baseline gap-1">
        <span className="text-3xl font-semibold tabular-nums tracking-tight">{value}</span>
        {suffix && <span className="text-sm text-muted">{suffix}</span>}
      </div>
      <p className="mt-1 text-xs text-muted">{sub}</p>
      <Progress value={progress} size="sm" className="mt-3" />
      <p className="mt-2 text-[11px] text-muted/80">{footer}</p>
    </motion.div>
  );
}

function SectionHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <h3 className="text-sm font-semibold tracking-tight">{title}</h3>
        {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

function TaskRow({
  task,
  busy,
  onToggle,
  showDue,
}: {
  task: Task;
  busy: boolean;
  onToggle: () => void;
  showDue?: boolean;
}) {
  const dueLabel = task.dueDate
    ? task.dueDate === new Date().toISOString().slice(0, 10)
      ? "Today"
      : task.dueDate < new Date().toISOString().slice(0, 10)
        ? `Overdue · ${formatDate(task.dueDate)}`
        : formatDate(task.dueDate)
    : "No due date";
  return (
    <div className="flex items-center gap-3 rounded-xl border border-transparent px-2 py-2 transition-colors hover:border-line hover:bg-soft/50">
      <input
        type="checkbox"
        className="check"
        checked={task.status === "completed"}
        disabled={busy}
        onChange={onToggle}
        aria-label={`Complete ${task.title}`}
      />
      <div className="min-w-0 flex-1">
        <p className={cn("truncate text-sm font-medium", task.status === "completed" && "text-muted line-through")}>
          {task.title}
        </p>
        <p className="mt-0.5 flex items-center gap-2 text-[11px] text-muted">
          <span>{task.category}</span>
          {showDue && task.dueDate && (
            <>
              <span className="text-muted/50">·</span>
              <span className={cn(task.dueDate < new Date().toISOString().slice(0, 10) && "text-red-400")}>{dueLabel}</span>
            </>
          )}
        </p>
      </div>
      <Badge tone={priorityTone(task.priority)}>{task.priority}</Badge>
    </div>
  );
}

function Ring({ value, size, stroke }: { value: number; size: number; stroke: number }) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  return (
    <svg width={size} height={size} className="shrink-0">
      <defs>
        <linearGradient id="ringGradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#2dd4bf" />
          <stop offset="100%" stopColor="#60a5fa" />
        </linearGradient>
      </defs>
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--soft)" strokeWidth={stroke} />
      <motion.circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="url(#ringGradient)"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={circumference}
        initial={{ strokeDashoffset: circumference }}
        animate={{ strokeDashoffset: circumference * (1 - Math.min(100, value) / 100) }}
        transition={{ duration: 1, ease: "easeOut" }}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      <text
        x="50%"
        y="50%"
        textAnchor="middle"
        dominantBaseline="central"
        fill="var(--ink)"
        fontSize={size * 0.22}
        fontWeight={600}
      >
        {value}%
      </text>
    </svg>
  );
}

function ChartEmpty({ text }: { text: string }) {
  return (
    <div className="flex h-[220px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line text-center">
      <TrendingUp className="h-5 w-5 text-muted" />
      <p className="max-w-xs text-xs text-muted">{text}</p>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div>
        <Skeleton className="h-3 w-40" />
        <Skeleton className="mt-3 h-9 w-72" />
        <Skeleton className="mt-2 h-4 w-56" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-40" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-12">
        <Skeleton className="h-72 lg:col-span-7" />
        <Skeleton className="h-72 lg:col-span-5" />
      </div>
      <div className="grid gap-4 lg:grid-cols-12">
        <Skeleton className="h-80 lg:col-span-7" />
        <Skeleton className="h-80 lg:col-span-5" />
      </div>
    </div>
  );
}
