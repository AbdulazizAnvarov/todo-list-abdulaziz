import { getDb, nowIso, plainAll, uid } from "@/lib/db";
import { defaultHabits } from "@/lib/auth";
import type {
  CheckIn,
  Goal,
  GoalMilestone,
  GoalPeriod,
  GoalStatus,
  Habit,
  HabitCompletion,
  Preferences,
  Priority,
  Task,
  TaskStatus,
} from "@/lib/types";

/* ---------------------------------- users --------------------------------- */

interface UserRow {
  id: string;
  email: string;
  name: string;
  timezone: string;
  avatar_color: string;
  created_at: string;
}

function mapUserRow(r: UserRow) {
  return {
    id: r.id,
    email: r.email,
    name: r.name,
    timezone: r.timezone,
    avatarColor: r.avatar_color,
    createdAt: r.created_at,
  };
}

export function createUser(email: string, name: string, passwordHash: string, timezone = "Asia/Tashkent") {
  const db = getDb();
  const id = uid();
  const ts = nowIso();
  db.prepare(
    "INSERT INTO users (id, email, name, password_hash, timezone, avatar_color, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
  ).run(id, email.toLowerCase(), name, passwordHash, timezone, "#2dd4bf", ts, ts);

  db.prepare(
    "INSERT INTO user_preferences (user_id, theme, notifications, week_starts_on, gemini_model, created_at, updated_at) VALUES (?, 'dark', 1, 'monday', 'gemini-2.5-flash', ?, ?)"
  ).run(id, ts, ts);

  const insertHabit = db.prepare(
    "INSERT INTO habits (id, user_id, name, icon, color, target_per_week, archived, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?)"
  );
  defaultHabits().forEach((h, index) => {
    insertHabit.run(uid(), id, h.name, h.icon, h.color, h.target, index, ts, ts);
  });

  const row = db.prepare("SELECT * FROM users WHERE id = ?").get(id) as unknown as UserRow;
  return mapUserRow(row);
}

export function findUserByEmail(email: string) {
  const row = getDb().prepare("SELECT * FROM users WHERE email = ?").get(email.toLowerCase()) as
    | UserRow
    | undefined;
  return row ? mapUserRow(row) : null;
}

export function getUserPasswordHash(userId: string): string | null {
  const row = getDb().prepare("SELECT password_hash FROM users WHERE id = ?").get(userId) as
    | { password_hash: string }
    | undefined;
  return row?.password_hash ?? null;
}

export function findUserById(id: string) {
  const row = getDb().prepare("SELECT * FROM users WHERE id = ?").get(id) as UserRow | undefined;
  return row ? mapUserRow(row) : null;
}

export function updateUserName(userId: string, name: string) {
  getDb().prepare("UPDATE users SET name = ?, updated_at = ? WHERE id = ?").run(name, nowIso(), userId);
}

export function updateUserPassword(userId: string, passwordHash: string) {
  const db = getDb();
  db.prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?").run(passwordHash, nowIso(), userId);
  // Invalidate every other session.
  db.prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
}

export function updateTimezone(userId: string, timezone: string) {
  getDb().prepare("UPDATE users SET timezone = ?, updated_at = ? WHERE id = ?").run(timezone, nowIso(), userId);
}

export function deleteUserAccount(userId: string) {
  getDb().prepare("DELETE FROM users WHERE id = ?").run(userId);
}

/* ---------------------------------- tasks --------------------------------- */

interface TaskRow {
  id: string;
  user_id: string;
  title: string;
  description: string;
  category: string;
  priority: Priority;
  status: TaskStatus;
  start_date: string | null;
  due_date: string | null;
  estimated_hours: number | null;
  actual_hours: number | null;
  completed_at: string | null;
  tags: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

function mapTask(r: TaskRow): Task {
  return {
    id: r.id,
    title: r.title,
    description: r.description,
    category: r.category,
    priority: r.priority,
    status: r.status,
    startDate: r.start_date,
    dueDate: r.due_date,
    estimatedHours: r.estimated_hours,
    actualHours: r.actual_hours,
    completedAt: r.completed_at,
    tags: safeTags(r.tags),
    notes: r.notes,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function safeTags(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw || "[]");
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function listTasks(userId: string): Task[] {
  const rows = getDb()
    .prepare("SELECT * FROM tasks WHERE user_id = ? ORDER BY created_at DESC")
    .all(userId) as unknown as TaskRow[];
  return rows.map(mapTask);
}

export function getTask(userId: string, id: string): Task | null {
  const row = getDb()
    .prepare("SELECT * FROM tasks WHERE id = ? AND user_id = ?")
    .get(id, userId) as TaskRow | undefined;
  return row ? mapTask(row) : null;
}

export interface TaskInput {
  title: string;
  description: string;
  category: string;
  priority: Priority;
  status: TaskStatus;
  startDate: string | null;
  dueDate: string | null;
  estimatedHours: number | null;
  actualHours: number | null;
  tags: string[];
  notes: string;
}

export function createTask(userId: string, input: TaskInput): Task {
  const db = getDb();
  const id = uid();
  const ts = nowIso();
  const completedAt = input.status === "completed" ? ts : null;
  db.prepare(
    `INSERT INTO tasks (id, user_id, title, description, category, priority, status, start_date, due_date,
      estimated_hours, actual_hours, completed_at, tags, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    userId,
    input.title,
    input.description,
    input.category,
    input.priority,
    input.status,
    input.startDate,
    input.dueDate,
    input.estimatedHours,
    input.actualHours,
    completedAt,
    JSON.stringify(input.tags),
    input.notes,
    ts,
    ts
  );
  return getTask(userId, id)!;
}

export function updateTask(userId: string, id: string, patch: Partial<TaskInput>): Task | null {
  const existing = getTask(userId, id);
  if (!existing) return null;

  const next: TaskInput = {
    title: patch.title ?? existing.title,
    description: patch.description ?? existing.description,
    category: patch.category ?? existing.category,
    priority: patch.priority ?? existing.priority,
    status: patch.status ?? existing.status,
    startDate: patch.startDate !== undefined ? patch.startDate : existing.startDate,
    dueDate: patch.dueDate !== undefined ? patch.dueDate : existing.dueDate,
    estimatedHours: patch.estimatedHours !== undefined ? patch.estimatedHours : existing.estimatedHours,
    actualHours: patch.actualHours !== undefined ? patch.actualHours : existing.actualHours,
    tags: patch.tags ?? existing.tags,
    notes: patch.notes ?? existing.notes,
  };

  const wasCompleted = existing.status === "completed";
  const nowCompleted = next.status === "completed";
  const completedAt = nowCompleted ? (wasCompleted ? existing.completedAt : nowIso()) : null;

  getDb()
    .prepare(
      `UPDATE tasks SET title = ?, description = ?, category = ?, priority = ?, status = ?, start_date = ?,
       due_date = ?, estimated_hours = ?, actual_hours = ?, completed_at = ?, tags = ?, notes = ?, updated_at = ?
       WHERE id = ? AND user_id = ?`
    )
    .run(
      next.title,
      next.description,
      next.category,
      next.priority,
      next.status,
      next.startDate,
      next.dueDate,
      next.estimatedHours,
      next.actualHours,
      completedAt,
      JSON.stringify(next.tags),
      next.notes,
      nowIso(),
      id,
      userId
    );
  return getTask(userId, id);
}

export function deleteTask(userId: string, id: string): boolean {
  const result = getDb().prepare("DELETE FROM tasks WHERE id = ? AND user_id = ?").run(id, userId);
  return Number(result.changes) > 0;
}

/* ---------------------------------- habits -------------------------------- */

interface HabitRow {
  id: string;
  user_id: string;
  name: string;
  icon: string;
  color: string;
  target_per_week: number;
  archived: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

function mapHabit(r: HabitRow): Habit {
  return {
    id: r.id,
    name: r.name,
    icon: r.icon,
    color: r.color,
    targetPerWeek: r.target_per_week,
    archived: Boolean(r.archived),
    sortOrder: r.sort_order,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function listHabits(userId: string, includeArchived = false): Habit[] {
  const rows = getDb()
    .prepare(
      includeArchived
        ? "SELECT * FROM habits WHERE user_id = ? ORDER BY archived ASC, sort_order ASC, created_at ASC"
        : "SELECT * FROM habits WHERE user_id = ? AND archived = 0 ORDER BY sort_order ASC, created_at ASC"
    )
    .all(userId) as unknown as HabitRow[];
  return rows.map(mapHabit);
}

export interface HabitInput {
  name: string;
  icon: string;
  color: string;
  targetPerWeek: number;
  archived: boolean;
}

export function createHabit(userId: string, input: HabitInput): Habit {
  const db = getDb();
  const id = uid();
  const ts = nowIso();
  const max = db
    .prepare("SELECT COALESCE(MAX(sort_order), 0) AS m FROM habits WHERE user_id = ?")
    .get(userId) as { m: number };
  db.prepare(
    "INSERT INTO habits (id, user_id, name, icon, color, target_per_week, archived, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
  ).run(id, userId, input.name, input.icon, input.color, input.targetPerWeek, input.archived ? 1 : 0, Number(max.m) + 1, ts, ts);
  const row = db.prepare("SELECT * FROM habits WHERE id = ?").get(id) as unknown as HabitRow;
  return mapHabit(row);
}

export function updateHabit(userId: string, id: string, patch: Partial<HabitInput>): Habit | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM habits WHERE id = ? AND user_id = ?").get(id, userId) as
    | HabitRow
    | undefined;
  if (!row) return null;
  const next = {
    name: patch.name ?? row.name,
    icon: patch.icon ?? row.icon,
    color: patch.color ?? row.color,
    target: patch.targetPerWeek ?? row.target_per_week,
    archived: patch.archived !== undefined ? (patch.archived ? 1 : 0) : row.archived,
  };
  db.prepare(
    "UPDATE habits SET name = ?, icon = ?, color = ?, target_per_week = ?, archived = ?, updated_at = ? WHERE id = ? AND user_id = ?"
  ).run(next.name, next.icon, next.color, next.target, next.archived, nowIso(), id, userId);
  const updated = db.prepare("SELECT * FROM habits WHERE id = ?").get(id) as unknown as HabitRow;
  return mapHabit(updated);
}

export function deleteHabit(userId: string, id: string): boolean {
  const result = getDb().prepare("DELETE FROM habits WHERE id = ? AND user_id = ?").run(id, userId);
  return Number(result.changes) > 0;
}

export function listHabitCompletions(userId: string, from?: string, to?: string): HabitCompletion[] {
  const db = getDb();
  let sql = "SELECT id, habit_id, date, created_at FROM habit_completions WHERE user_id = ?";
  const params: string[] = [userId];
  if (from) {
    sql += " AND date >= ?";
    params.push(from);
  }
  if (to) {
    sql += " AND date <= ?";
    params.push(to);
  }
  sql += " ORDER BY date ASC";
  const rows = db.prepare(sql).all(...params) as unknown as {
    id: string;
    habit_id: string;
    date: string;
    created_at: string;
  }[];
  return rows.map((r) => ({ id: r.id, habitId: r.habit_id, date: r.date, createdAt: r.created_at }));
}

export function setHabitCompletion(userId: string, habitId: string, date: string, completed: boolean): boolean {
  const db = getDb();
  const habit = db
    .prepare("SELECT id FROM habits WHERE id = ? AND user_id = ?")
    .get(habitId, userId);
  if (!habit) return false;
  if (completed) {
    db.prepare(
      "INSERT INTO habit_completions (id, user_id, habit_id, date, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(habit_id, date) DO NOTHING"
    ).run(uid(), userId, habitId, date, nowIso());
  } else {
    db.prepare("DELETE FROM habit_completions WHERE habit_id = ? AND date = ? AND user_id = ?").run(
      habitId,
      date,
      userId
    );
  }
  return true;
}

/* ---------------------------------- goals --------------------------------- */

interface GoalRow {
  id: string;
  user_id: string;
  title: string;
  description: string;
  category: string;
  period: GoalPeriod;
  start_date: string;
  target_date: string | null;
  priority: Priority;
  current_value: number;
  target_value: number;
  status: GoalStatus;
  created_at: string;
  updated_at: string;
}

interface MilestoneRow {
  id: string;
  goal_id: string;
  title: string;
  due_date: string | null;
  completed_at: string | null;
  sort_order: number;
}

function mapGoal(r: GoalRow, milestones: MilestoneRow[]): Goal {
  return {
    id: r.id,
    title: r.title,
    description: r.description,
    category: r.category,
    period: r.period,
    startDate: r.start_date,
    targetDate: r.target_date,
    priority: r.priority,
    currentValue: r.current_value,
    targetValue: r.target_value,
    status: r.status,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    milestones: milestones.map((m) => ({
      id: m.id,
      goalId: m.goal_id,
      title: m.title,
      dueDate: m.due_date,
      completedAt: m.completed_at,
      sortOrder: m.sort_order,
    })),
  };
}

export function listGoals(userId: string, includeArchived = false): Goal[] {
  const db = getDb();
  const rows = db
    .prepare(
      includeArchived
        ? "SELECT * FROM goals WHERE user_id = ? ORDER BY status ASC, created_at DESC"
        : "SELECT * FROM goals WHERE user_id = ? AND status != 'archived' ORDER BY created_at DESC"
    )
    .all(userId) as unknown as GoalRow[];
  const ms = db
    .prepare("SELECT * FROM goal_milestones WHERE user_id = ? ORDER BY sort_order ASC, created_at ASC")
    .all(userId) as unknown as MilestoneRow[];
  const byGoal = new Map<string, MilestoneRow[]>();
  for (const m of ms) {
    const list = byGoal.get(m.goal_id) ?? [];
    list.push(m);
    byGoal.set(m.goal_id, list);
  }
  return rows.map((r) => mapGoal(r, byGoal.get(r.id) ?? []));
}

export interface GoalInput {
  title: string;
  description: string;
  category: string;
  period: GoalPeriod;
  startDate: string;
  targetDate: string | null;
  priority: Priority;
  currentValue: number;
  targetValue: number;
  status: GoalStatus;
}

export function createGoal(userId: string, input: GoalInput): Goal {
  const db = getDb();
  const id = uid();
  const ts = nowIso();
  db.prepare(
    `INSERT INTO goals (id, user_id, title, description, category, period, start_date, target_date, priority,
      current_value, target_value, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    userId,
    input.title,
    input.description,
    input.category,
    input.period,
    input.startDate,
    input.targetDate,
    input.priority,
    input.currentValue,
    input.targetValue,
    input.status,
    ts,
    ts
  );
  return listGoals(userId, true).find((g) => g.id === id)!;
}

export function updateGoal(userId: string, id: string, patch: Partial<GoalInput>): Goal | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM goals WHERE id = ? AND user_id = ?").get(id, userId) as GoalRow | undefined;
  if (!row) return null;
  const next: GoalInput = {
    title: patch.title ?? row.title,
    description: patch.description ?? row.description,
    category: patch.category ?? row.category,
    period: patch.period ?? row.period,
    startDate: patch.startDate ?? row.start_date,
    targetDate: patch.targetDate !== undefined ? patch.targetDate : row.target_date,
    priority: patch.priority ?? row.priority,
    currentValue: patch.currentValue ?? row.current_value,
    targetValue: patch.targetValue ?? row.target_value,
    status: patch.status ?? row.status,
  };
  if (next.targetValue > 0 && next.currentValue >= next.targetValue && next.status === "active") {
    next.status = "completed";
  }
  db.prepare(
    `UPDATE goals SET title = ?, description = ?, category = ?, period = ?, start_date = ?, target_date = ?,
     priority = ?, current_value = ?, target_value = ?, status = ?, updated_at = ? WHERE id = ? AND user_id = ?`
  ).run(
    next.title,
    next.description,
    next.category,
    next.period,
    next.startDate,
    next.targetDate,
    next.priority,
    next.currentValue,
    next.targetValue,
    next.status,
    nowIso(),
    id,
    userId
  );
  return listGoals(userId, true).find((g) => g.id === id) ?? null;
}

export function deleteGoal(userId: string, id: string): boolean {
  const result = getDb().prepare("DELETE FROM goals WHERE id = ? AND user_id = ?").run(id, userId);
  return Number(result.changes) > 0;
}

export function addMilestone(userId: string, goalId: string, title: string, dueDate: string | null): GoalMilestone | null {
  const db = getDb();
  const goal = db.prepare("SELECT id FROM goals WHERE id = ? AND user_id = ?").get(goalId, userId);
  if (!goal) return null;
  const max = db
    .prepare("SELECT COALESCE(MAX(sort_order), 0) AS m FROM goal_milestones WHERE goal_id = ?")
    .get(goalId) as { m: number };
  const id = uid();
  db.prepare(
    "INSERT INTO goal_milestones (id, goal_id, user_id, title, due_date, completed_at, sort_order, created_at) VALUES (?, ?, ?, ?, ?, NULL, ?, ?)"
  ).run(id, goalId, userId, title, dueDate, Number(max.m) + 1, nowIso());
  return {
    id,
    goalId,
    title,
    dueDate,
    completedAt: null,
    sortOrder: Number(max.m) + 1,
  };
}

export function toggleMilestone(userId: string, milestoneId: string, completed: boolean): boolean {
  const result = getDb()
    .prepare("UPDATE goal_milestones SET completed_at = ? WHERE id = ? AND user_id = ?")
    .run(completed ? nowIso() : null, milestoneId, userId);
  return Number(result.changes) > 0;
}

export function deleteMilestone(userId: string, milestoneId: string): boolean {
  const result = getDb().prepare("DELETE FROM goal_milestones WHERE id = ? AND user_id = ?").run(milestoneId, userId);
  return Number(result.changes) > 0;
}

/* -------------------------------- check-ins ------------------------------- */

interface CheckinRow {
  id: string;
  user_id: string;
  date: string;
  mood: number | null;
  energy: number | null;
  stress: number | null;
  sleep_hours: number | null;
  sleep_quality: number | null;
  reflection: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

function mapCheckin(r: CheckinRow): CheckIn {
  return {
    id: r.id,
    date: r.date,
    mood: r.mood,
    energy: r.energy,
    stress: r.stress,
    sleepHours: r.sleep_hours,
    sleepQuality: r.sleep_quality,
    reflection: r.reflection,
    notes: r.notes,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export interface CheckinInput {
  date: string;
  mood: number | null;
  energy: number | null;
  stress: number | null;
  sleepHours: number | null;
  sleepQuality: number | null;
  reflection: string;
  notes: string;
}

export function upsertCheckIn(userId: string, input: CheckinInput): CheckIn {
  const db = getDb();
  const ts = nowIso();
  const existing = db
    .prepare("SELECT id FROM daily_checkins WHERE user_id = ? AND date = ?")
    .get(userId, input.date) as { id: string } | undefined;
  if (existing) {
    db.prepare(
      `UPDATE daily_checkins SET mood = ?, energy = ?, stress = ?, sleep_hours = ?, sleep_quality = ?,
       reflection = ?, notes = ?, updated_at = ? WHERE id = ? AND user_id = ?`
    ).run(
      input.mood,
      input.energy,
      input.stress,
      input.sleepHours,
      input.sleepQuality,
      input.reflection,
      input.notes,
      ts,
      existing.id,
      userId
    );
    const row = db.prepare("SELECT * FROM daily_checkins WHERE id = ?").get(existing.id) as unknown as CheckinRow;
    return mapCheckin(row);
  }
  const id = uid();
  db.prepare(
    `INSERT INTO daily_checkins (id, user_id, date, mood, energy, stress, sleep_hours, sleep_quality, reflection, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    userId,
    input.date,
    input.mood,
    input.energy,
    input.stress,
    input.sleepHours,
    input.sleepQuality,
    input.reflection,
    input.notes,
    ts,
    ts
  );
  const row = db.prepare("SELECT * FROM daily_checkins WHERE id = ?").get(id) as unknown as CheckinRow;
  return mapCheckin(row);
}

export function getCheckIn(userId: string, date: string): CheckIn | null {
  const row = getDb()
    .prepare("SELECT * FROM daily_checkins WHERE user_id = ? AND date = ?")
    .get(userId, date) as unknown as CheckinRow | undefined;
  return row ? mapCheckin(row) : null;
}

export function listCheckIns(userId: string, from?: string, to?: string): CheckIn[] {
  const db = getDb();
  let sql = "SELECT * FROM daily_checkins WHERE user_id = ?";
  const params: string[] = [userId];
  if (from) {
    sql += " AND date >= ?";
    params.push(from);
  }
  if (to) {
    sql += " AND date <= ?";
    params.push(to);
  }
  sql += " ORDER BY date DESC";
  return (db.prepare(sql).all(...params) as unknown as CheckinRow[]).map(mapCheckin);
}

/* -------------------------------- preferences ------------------------------ */

export function getPreferences(userId: string): Preferences {
  const db = getDb();
  let row = db
    .prepare(
      "SELECT theme, notifications, week_starts_on, gemini_model FROM user_preferences WHERE user_id = ?"
    )
    .get(userId) as
    | { theme: "dark" | "light" | "system"; notifications: number; week_starts_on: string; gemini_model: string }
    | undefined;
  if (!row) {
    const ts = nowIso();
    db.prepare(
      "INSERT INTO user_preferences (user_id, theme, notifications, week_starts_on, gemini_model, created_at, updated_at) VALUES (?, 'dark', 1, 'monday', 'gemini-2.5-flash', ?, ?)"
    ).run(userId, ts, ts);
    row = { theme: "dark", notifications: 1, week_starts_on: "monday", gemini_model: "gemini-2.5-flash" };
  }
  return {
    theme: row.theme,
    notifications: Boolean(row.notifications),
    weekStartsOn: row.week_starts_on,
    geminiModel: row.gemini_model,
  };
}

export function updatePreferences(
  userId: string,
  patch: Partial<{ theme: "dark" | "light" | "system"; notifications: boolean; weekStartsOn: string; geminiModel: string }>
): Preferences {
  const db = getDb();
  const current = getPreferences(userId);
  const next = {
    theme: patch.theme ?? current.theme,
    notifications: patch.notifications !== undefined ? (patch.notifications ? 1 : 0) : current.notifications ? 1 : 0,
    week_starts_on: patch.weekStartsOn ?? current.weekStartsOn,
    gemini_model: patch.geminiModel ?? current.geminiModel,
  };
  db.prepare(
    "UPDATE user_preferences SET theme = ?, notifications = ?, week_starts_on = ?, gemini_model = ?, updated_at = ? WHERE user_id = ?"
  ).run(next.theme, next.notifications, next.week_starts_on, next.gemini_model, nowIso(), userId);
  return {
    theme: next.theme,
    notifications: Boolean(next.notifications),
    weekStartsOn: next.week_starts_on,
    geminiModel: next.gemini_model,
  };
}

/* ---------------------------------- export --------------------------------- */

export function exportAllData(userId: string) {
  const db = getDb();
  return {
    exportedAt: nowIso(),
    profile: findUserById(userId),
    preferences: getPreferences(userId),
    tasks: listTasks(userId),
    habits: listHabits(userId, true),
    habitCompletions: listHabitCompletions(userId),
    goals: listGoals(userId, true),
    checkIns: listCheckIns(userId),
  };
}

export function rawRows(
  userId: string,
  table: "tasks" | "habits" | "habit_completions" | "goals" | "goal_milestones" | "daily_checkins"
): Record<string, unknown>[] {
  return plainAll<Record<string, unknown>>(
    getDb().prepare(`SELECT * FROM ${table} WHERE user_id = ?`).all(userId)
  );
}
