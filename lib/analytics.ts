import {
  addDays,
  dateKeyInTz,
  daysBetween,
  daysInMonth,
  monthKeyOf,
  startOfWeekKey,
} from "@/lib/dates";
import {
  listCheckIns,
  listGoals,
  listHabits,
  listHabitCompletions,
  listTasks,
} from "@/lib/repository";
import type {
  ActivityItem,
  DashboardPayload,
  DashboardStats,
  Goal,
  Habit,
  Task,
} from "@/lib/types";

const STREAK_THRESHOLD = 0.8;

function ratio(completed: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((completed / total) * 1000) / 10;
}

function safeDiv(n: number, d: number): number {
  if (!Number.isFinite(n) || d <= 0) return 0;
  return n / d;
}

export function goalProgress(goal: Goal): number {
  if (goal.targetValue <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((goal.currentValue / goal.targetValue) * 1000) / 10));
}

function completionKey(task: Task, tz: string): string | null {
  if (!task.completedAt) return null;
  return dateKeyInTz(tz, new Date(task.completedAt));
}

/**
 * Consecutive days with at least STREAK_THRESHOLD of active habits completed.
 * Today counts when complete; an unfinished today does not break a streak that
 * is alive as of yesterday.
 */
function streaks(
  days: { date: string; completed: number; expected: number }[],
  today: string
): { current: number; longest: number } {
  const map = new Map(days.map((d) => [d.date, d]));
  let longest = 0;
  let run = 0;
  for (const d of days) {
    const r = d.expected > 0 ? d.completed / d.expected : 0;
    if (r >= STREAK_THRESHOLD) {
      run++;
      longest = Math.max(longest, run);
    } else {
      run = 0;
    }
  }

  let current = 0;
  let cursor = today;
  // If today is not complete yet, start from yesterday so the streak survives.
  const todayRow = map.get(today);
  const todayOk = todayRow ? todayRow.expected > 0 && todayRow.completed / todayRow.expected >= STREAK_THRESHOLD : false;
  if (!todayOk) cursor = addDays(today, -1);
  for (let i = 0; i < 400; i++) {
    const row = map.get(cursor);
    const ok = row ? row.expected > 0 && row.completed / row.expected >= STREAK_THRESHOLD : false;
    if (!ok) break;
    current++;
    cursor = addDays(cursor, -1);
  }
  return { current, longest: Math.max(longest, current) };
}

function habitDayMap(habits: Habit[], completions: { habitId: string; date: string }[]) {
  const byDate = new Map<string, Set<string>>();
  for (const c of completions) {
    const set = byDate.get(c.date) ?? new Set<string>();
    set.add(c.habitId);
    byDate.set(c.date, set);
  }
  const firstHabitDay = habits.length
    ? habits.reduce((min, h) => (h.createdAt.slice(0, 10) < min ? h.createdAt.slice(0, 10) : min), "9999-12-31")
    : null;
  return { byDate, firstHabitDay };
}

function expectedForDay(habits: Habit[], day: string): number {
  // Only habits that already existed on that day are expected.
  return habits.filter((h) => h.createdAt.slice(0, 10) <= day).length;
}

export function habitRateForRange(
  habits: Habit[],
  completions: { habitId: string; date: string }[],
  from: string,
  to: string
): number {
  if (!habits.length) return 0;
  const ids = new Set(habits.map((h) => h.id));
  const byDate = new Map<string, number>();
  for (const c of completions) {
    if (!ids.has(c.habitId)) continue;
    byDate.set(c.date, (byDate.get(c.date) ?? 0) + 1);
  }
  const days = daysBetween(from, to);
  let completed = 0;
  let expected = 0;
  for (const day of days) {
    const exp = expectedForDay(habits, day);
    expected += exp;
    completed += Math.min(byDate.get(day) ?? 0, exp);
  }
  return ratio(completed, expected);
}

function habitStreakForHabit(habitId: string, completions: Set<string>, today: string): number {
  let streak = 0;
  let cursor = completions.has(today) ? today : addDays(today, -1);
  for (let i = 0; i < 400; i++) {
    if (completions.has(cursor)) {
      streak++;
      cursor = addDays(cursor, -1);
    } else break;
  }
  return streak;
}

interface DayAgg {
  date: string;
  completed: number;
  due: number;
  created: number;
  habitCompleted: number;
  habitExpected: number;
}

function aggregateDays(
  tasks: Task[],
  habits: Habit[],
  completions: { habitId: string; date: string }[],
  from: string,
  to: string,
  tz: string
): DayAgg[] {
  const days = daysBetween(from, to);
  const { byDate } = habitDayMap(habits, completions);
  const completedByDay = new Map<string, number>();
  const dueByDay = new Map<string, number>();
  const createdByDay = new Map<string, number>();

  for (const task of tasks) {
    const ck = completionKey(task, tz);
    if (ck && ck >= from && ck <= to) {
      completedByDay.set(ck, (completedByDay.get(ck) ?? 0) + 1);
    }
    if (task.dueDate && task.dueDate >= from && task.dueDate <= to) {
      dueByDay.set(task.dueDate, (dueByDay.get(task.dueDate) ?? 0) + 1);
    }
    const createdKey = dateKeyInTz(tz, new Date(task.createdAt));
    if (createdKey >= from && createdKey <= to) {
      createdByDay.set(createdKey, (createdByDay.get(createdKey) ?? 0) + 1);
    }
  }

  return days.map((date) => {
    const set = byDate.get(date);
    const exp = expectedForDay(habits, date);
    return {
      date,
      completed: completedByDay.get(date) ?? 0,
      due: dueByDay.get(date) ?? 0,
      created: createdByDay.get(date) ?? 0,
      habitCompleted: set ? Math.min(set.size, exp) : 0,
      habitExpected: exp,
    };
  });
}

export function weeklyProductivityScore(
  tasks: Task[],
  habits: Habit[],
  completions: { habitId: string; date: string }[],
  goals: Goal[],
  checkins: { date: string; mood: number | null; energy: number | null; stress: number | null }[],
  today: string,
  tz: string
): number {
  const from = addDays(today, -6);
  const days = aggregateDays(tasks, habits, completions, from, today, tz);
  const due = days.reduce((s, d) => s + d.due, 0);
  const completed = days.reduce((s, d) => s + d.completed, 0);
  const taskScore = ratio(completed, due) || (completed > 0 ? 100 : 0);
  const habitScore = habitRateForRange(habits, completions, from, today);
  const activeGoals = goals.filter((g) => g.status === "active");
  const goalScore = activeGoals.length
    ? activeGoals.reduce((s, g) => s + goalProgress(g), 0) / activeGoals.length
    : 0;
  const recentCheckins = checkins.filter((c) => c.date >= from && c.date <= today);
  let wellnessScore: number | null = null;
  if (recentCheckins.length) {
    const moods = recentCheckins.filter((c) => c.mood).map((c) => c.mood!);
    const energies = recentCheckins.filter((c) => c.energy).map((c) => c.energy!);
    if (moods.length || energies.length) {
      const values = [...moods, ...energies];
      wellnessScore = (values.reduce((s, v) => s + v, 0) / values.length / 5) * 100;
    }
  }

  const parts: { weight: number; value: number }[] = [
    { weight: 0.4, value: taskScore },
    { weight: 0.3, value: habitScore },
    { weight: 0.2, value: goalScore },
  ];
  if (wellnessScore !== null) parts.push({ weight: 0.1, value: wellnessScore });
  const totalWeight = parts.reduce((s, p) => s + p.weight, 0);
  return Math.round(parts.reduce((s, p) => s + p.value * p.weight, 0) / totalWeight);
}

export function computeDashboard(userId: string, today: string, tz: string): DashboardPayload {
  const tasks = listTasks(userId);
  const habits = listHabits(userId);
  const goals = listGoals(userId);
  const allCompletions = listHabitCompletions(userId);
  const checkins = listCheckIns(userId);

  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === "completed").length;
  const pendingTasks = totalTasks - completedTasks;
  const overdueTasks = tasks.filter(
    (t) => t.status !== "completed" && t.dueDate && t.dueDate < today
  ).length;
  const completionRate = ratio(completedTasks, totalTasks);

  const todayDue = tasks.filter((t) => t.dueDate === today);
  const todayDone = todayDue.filter((t) => t.status === "completed").length;

  const month = monthKeyOf(today);
  const monthStart = `${month}-01`;
  const elapsed = Number(today.slice(8, 10));
  const monthRate = habitRateForRange(habits, allCompletions, monthStart, today);

  const allDays = aggregateDays(
    tasks,
    habits,
    allCompletions,
    addDays(today, -365),
    today,
    tz
  );
  const { current, longest } = streaks(
    allDays.map((d) => ({ date: d.date, completed: d.habitCompleted, expected: d.habitExpected })),
    today
  );

  const score = weeklyProductivityScore(tasks, habits, allCompletions, goals, checkins, today, tz);

  const stats: DashboardStats = {
    totalTasks,
    completedTasks,
    pendingTasks,
    overdueTasks,
    completionRate,
    currentStreak: current,
    longestStreak: longest,
    monthlyHabitConsistency: monthRate,
    activeGoals: goals.filter((g) => g.status === "active").length,
    weeklyProductivityScore: score,
    todayCompletionRate: ratio(todayDone, todayDue.length),
  };

  const todayPriorities = tasks
    .filter((t) => t.status !== "completed" && (t.dueDate === today || (t.dueDate && t.dueDate < today)))
    .sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority) || (a.dueDate! < b.dueDate! ? -1 : 1))
    .slice(0, 5);

  const upcomingDeadlines = tasks
    .filter((t) => t.status !== "completed" && t.dueDate && t.dueDate > today)
    .sort((a, b) => (a.dueDate! < b.dueDate! ? -1 : 1))
    .slice(0, 5);

  const recentActivity = buildActivity(tasks, allCompletions, habits, goals, checkins);

  const weekFrom = addDays(today, -6);
  const weekDays = aggregateDays(tasks, habits, allCompletions, weekFrom, today, tz);
  const weeklyPerformance = weekDays.map((d) => ({
    date: d.date,
    completed: d.completed,
    created: d.created,
    habitRate: ratio(d.habitCompleted, d.habitExpected),
  }));

  const monthlyProgress = buildMonthlyProgress(tasks, habits, allCompletions, today, tz);

  const activeGoals = goals.filter((g) => g.status === "active");
  const byPeriod = (["daily", "weekly", "monthly", "yearly", "long_term"] as const).map((period) => {
    const list = goals.filter((g) => g.period === period);
    return {
      period,
      total: list.length,
      completed: list.filter((g) => g.status === "completed").length,
      progress: list.length
        ? Math.round(list.reduce((s, g) => s + goalProgress(g), 0) / list.length)
        : 0,
    };
  });

  return {
    stats,
    todayPriorities,
    upcomingDeadlines,
    recentActivity,
    habitOverview: {
      habits: habits.map((h) => ({
        ...h,
        todayDone: allCompletions.some((c) => c.habitId === h.id && c.date === today),
        weekRate: habitRateForRange([h], allCompletions, weekFrom, today),
      })),
      todayCompleted: allCompletions.filter(
        (c) => c.date === today && habits.some((h) => h.id === c.habitId)
      ).length,
      todayTotal: habits.length,
      weekRate: habitRateForRange(habits, allCompletions, weekFrom, today),
      monthRate,
    },
    weeklyPerformance,
    monthlyProgress,
    goalOverview: {
      active: activeGoals.slice(0, 4),
      completedCount: goals.filter((g) => g.status === "completed").length,
      totalCount: goals.length,
      avgProgress: goals.length
        ? Math.round(goals.reduce((s, g) => s + goalProgress(g), 0) / goals.length)
        : 0,
      byPeriod,
    },
  };
}

function priorityRank(p: string): number {
  return { critical: 0, high: 1, medium: 2, low: 3 }[p] ?? 9;
}

function buildMonthlyProgress(
  tasks: Task[],
  habits: Habit[],
  completions: { habitId: string; date: string }[],
  today: string,
  tz: string
) {
  const out: { month: string; taskCompletion: number; habitRate: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const monthDate = new Date(`${today}T12:00:00Z`);
    monthDate.setUTCMonth(monthDate.getUTCMonth() - i);
    const month = `${monthDate.getUTCFullYear()}-${String(monthDate.getUTCMonth() + 1).padStart(2, "0")}`;
    const from = `${month}-01`;
    const to = month === monthKeyOf(today) ? today : `${month}-${String(daysInMonth(month)).padStart(2, "0")}`;
    const monthTasks = tasks.filter((t) => t.dueDate && t.dueDate >= from && t.dueDate <= to);
    const done = monthTasks.filter((t) => t.status === "completed").length;
    out.push({
      month,
      taskCompletion: ratio(done, monthTasks.length),
      habitRate: habitRateForRange(habits, completions, from, to),
    });
  }
  return out;
}

function buildActivity(
  tasks: Task[],
  completions: { id: string; habitId: string; date: string; createdAt: string }[],
  habits: Habit[],
  goals: Goal[],
  checkins: { date: string; updatedAt: string; mood: number | null }[]
): ActivityItem[] {
  const items: ActivityItem[] = [];
  const habitNames = new Map(habits.map((h) => [h.id, h.name]));

  for (const t of tasks.slice(0, 40)) {
    if (t.status === "completed" && t.completedAt) {
      items.push({
        id: `task-${t.id}`,
        type: "task",
        title: t.title,
        detail: "Task completed",
        at: t.completedAt,
      });
    } else {
      const justCreated = new Date(t.updatedAt).getTime() - new Date(t.createdAt).getTime() < 2000;
      items.push({
        id: `task-${t.id}`,
        type: "task",
        title: t.title,
        detail: t.status === "blocked" ? "Task blocked" : justCreated ? "Task created" : "Task updated",
        at: t.updatedAt,
      });
    }
  }
  const latestHabit = new Map<string, { id: string; habitId: string; at: string }>();
  for (const c of completions) {
    const key = c.habitId;
    if (!latestHabit.has(key) || latestHabit.get(key)!.at < c.createdAt) {
      latestHabit.set(key, { id: c.id, habitId: c.habitId, at: c.createdAt });
    }
  }
  for (const entry of latestHabit.values()) {
    items.push({
      id: `habit-${entry.id}`,
      type: "habit",
      title: habitNames.get(entry.habitId) ?? "Habit",
      detail: "Habit completed",
      at: entry.at,
    });
  }
  for (const g of goals.slice(0, 10)) {
    items.push({
      id: `goal-${g.id}`,
      type: "goal",
      title: g.title,
      detail: g.status === "completed" ? "Goal completed" : "Goal updated",
      at: g.updatedAt,
    });
  }
  for (const c of checkins.slice(0, 10)) {
    items.push({
      id: `checkin-${c.date}`,
      type: "checkin",
      title: c.mood ? `Mood ${c.mood}/5` : "Daily check-in",
      detail: "Wellness recorded",
      at: c.updatedAt,
    });
  }
  return items.sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 8);
}

/* ------------------------------ analytics page ----------------------------- */

export interface AnalyticsPayload {
  range: { from: string; to: string };
  kpis: {
    tasksCompleted: number;
    tasksCreated: number;
    dailyCompletionRate: number;
    weeklyCompletionRate: number;
    monthlyCompletionRate: number;
    overallProductivity: number;
    habitConsistency: number;
    currentStreak: number;
    longestStreak: number;
    goalAchievementRate: number;
    overdueTasks: number;
    focusHours: number;
    activeHabits: number;
    totalCompletions: number;
  };
  daily: { date: string; completed: number; due: number; rate: number }[];
  weeklyTrend: { week: string; completed: number; created: number; habitRate: number }[];
  categoryTime: { category: string; hours: number; tasks: number }[];
  categoryCompletion: { category: string; completed: number; total: number; rate: number }[];
  habitStats: {
    habit: Habit;
    completed: number;
    expected: number;
    rate: number;
    streak: number;
    longest: number;
    missed: number;
  }[];
  heatmap: { date: string; ratio: number; completed: number; expected: number }[];
  wellnessTrend: {
    date: string;
    mood: number | null;
    energy: number | null;
    stress: number | null;
    sleepHours: number | null;
  }[];
  goalProgress: { id: string; title: string; progress: number; period: string; status: string }[];
}

export function computeAnalytics(
  userId: string,
  from: string,
  to: string,
  category: string | null,
  today: string,
  tz: string
): AnalyticsPayload {
  const allTasks = listTasks(userId);
  const tasks = category ? allTasks.filter((t) => t.category === category) : allTasks;
  const habits = listHabits(userId);
  const completions = listHabitCompletions(userId);
  const goals = listGoals(userId);
  const checkins = listCheckIns(userId);

  const days = aggregateDays(tasks, habits, completions, from, to, tz);
  const due = days.reduce((s, d) => s + d.due, 0);
  const completed = days.reduce((s, d) => s + d.completed, 0);
  const created = days.reduce((s, d) => s + d.created, 0);

  const monthKey = monthKeyOf(today);
  const monthStart = `${monthKey}-01`;
  const monthDays = aggregateDays(tasks, habits, completions, monthStart, today, tz);
  const monthlyCompletionRate = ratio(
    monthDays.reduce((s, d) => s + d.completed, 0),
    monthDays.reduce((s, d) => s + d.due, 0)
  );

  const weekStart = startOfWeekKey(today, "monday");
  const weekDays = aggregateDays(tasks, habits, completions, weekStart, today, tz);
  const weeklyCompletionRate = ratio(
    weekDays.reduce((s, d) => s + d.completed, 0),
    weekDays.reduce((s, d) => s + d.due, 0)
  );

  const habitConsistency = habitRateForRange(habits, completions, from, to);
  const goalAchievementRate = goals.length
    ? ratio(goals.filter((g) => g.status === "completed").length, goals.length)
    : 0;

  const allTimeDays = aggregateDays(tasks, habits, completions, addDays(today, -365), today, tz);
  const { current, longest } = streaks(
    allTimeDays.map((d) => ({ date: d.date, completed: d.habitCompleted, expected: d.habitExpected })),
    today
  );

  const overallProductivity = weeklyProductivityScore(
    tasks,
    habits,
    completions,
    goals,
    checkins,
    today,
    tz
  );

  const focusByCategory = new Map<string, { hours: number; tasks: number }>();
  for (const t of tasks) {
    if (t.status !== "completed") continue;
    const ck = completionKey(t, tz);
    if (!ck || ck < from || ck > to) continue;
    const hours = t.actualHours ?? t.estimatedHours ?? 0;
    const entry = focusByCategory.get(t.category) ?? { hours: 0, tasks: 0 };
    entry.hours += hours;
    entry.tasks += 1;
    focusByCategory.set(t.category, entry);
  }
  const categoryTime = [...focusByCategory.entries()]
    .map(([category, v]) => ({ category, hours: Math.round(v.hours * 10) / 10, tasks: v.tasks }))
    .sort((a, b) => b.hours - a.hours);

  const catAgg = new Map<string, { completed: number; total: number }>();
  for (const t of tasks) {
    if (t.dueDate && (t.dueDate < from || t.dueDate > to)) continue;
    const entry = catAgg.get(t.category) ?? { completed: 0, total: 0 };
    entry.total++;
    if (t.status === "completed") entry.completed++;
    catAgg.set(t.category, entry);
  }
  const categoryCompletion = [...catAgg.entries()]
    .map(([category, v]) => ({ category, completed: v.completed, total: v.total, rate: ratio(v.completed, v.total) }))
    .sort((a, b) => b.total - a.total);

  const { byDate } = habitDayMap(habits, completions);
  const habitStats = habits.map((h) => {
    const dates = new Set(completions.filter((c) => c.habitId === h.id).map((c) => c.date));
    const rangeDays = daysBetween(from, to);
    const expected = rangeDays.filter((d) => h.createdAt.slice(0, 10) <= d).length;
    const done = rangeDays.filter((d) => dates.has(d)).length;
    let best = 0;
    let run = 0;
    for (const d of rangeDays) {
      if (dates.has(d)) {
        run++;
        best = Math.max(best, run);
      } else run = 0;
    }
    return {
      habit: h,
      completed: done,
      expected,
      rate: ratio(done, expected),
      streak: habitStreakForHabit(h.id, dates, today),
      longest: best,
      missed: Math.max(0, expected - done),
    };
  });

  const heatmap = days.map((d) => ({
    date: d.date,
    ratio: ratio(d.habitCompleted, d.habitExpected),
    completed: d.habitCompleted,
    expected: d.habitExpected,
  }));

  const weeklyTrend: AnalyticsPayload["weeklyTrend"] = [];
  let cursor = startOfWeekKey(from, "monday");
  let guard = 0;
  while (cursor <= to && guard < 60) {
    const wEnd = addDays(cursor, 6);
    const wDays = days.filter((d) => d.date >= cursor && d.date <= wEnd);
    weeklyTrend.push({
      week: cursor,
      completed: wDays.reduce((s, d) => s + d.completed, 0),
      created: wDays.reduce((s, d) => s + d.created, 0),
      habitRate: ratio(
        wDays.reduce((s, d) => s + d.habitCompleted, 0),
        wDays.reduce((s, d) => s + d.habitExpected, 0)
      ),
    });
    cursor = addDays(cursor, 7);
    guard++;
  }

  const wellnessTrend = days.map((d) => {
    const c = checkins.find((x) => x.date === d.date);
    return {
      date: d.date,
      mood: c?.mood ?? null,
      energy: c?.energy ?? null,
      stress: c?.stress ?? null,
      sleepHours: c?.sleepHours ?? null,
    };
  });

  const daily = days.map((d) => ({
    date: d.date,
    completed: d.completed,
    due: d.due,
    rate: ratio(d.completed, d.due),
  }));

  return {
    range: { from, to },
    kpis: {
      tasksCompleted: completed,
      tasksCreated: created,
      dailyCompletionRate: ratio(days[days.length - 1]?.completed ?? 0, days[days.length - 1]?.due ?? 0),
      weeklyCompletionRate,
      monthlyCompletionRate,
      overallProductivity,
      habitConsistency,
      currentStreak: current,
      longestStreak: longest,
      goalAchievementRate,
      overdueTasks: tasks.filter((t) => t.status !== "completed" && t.dueDate && t.dueDate < today).length,
      focusHours: Math.round(categoryTime.reduce((s, c) => s + c.hours, 0) * 10) / 10,
      activeHabits: habits.length,
      totalCompletions: completions.filter((c) => c.date >= from && c.date <= to).length,
    },
    daily,
    weeklyTrend,
    categoryTime,
    categoryCompletion,
    habitStats,
    heatmap,
    wellnessTrend,
    goalProgress: goals.slice(0, 8).map((g) => ({
      id: g.id,
      title: g.title,
      progress: goalProgress(g),
      period: g.period,
      status: g.status,
    })),
  };
}
