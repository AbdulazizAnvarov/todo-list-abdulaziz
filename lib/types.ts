export type Priority = "critical" | "high" | "medium" | "low";
export type TaskStatus = "not_started" | "in_progress" | "completed" | "blocked";
export type GoalPeriod = "daily" | "weekly" | "monthly" | "yearly" | "long_term";
export type GoalStatus = "active" | "completed" | "archived";
export type Theme = "dark" | "light" | "system";

export const TASK_CATEGORIES = [
  "University",
  "Cybersecurity",
  "Personal Projects",
  "English Learning",
  "Health & Fitness",
  "Personal Development",
  "Other",
] as const;

export const GOAL_CATEGORIES = [
  "University",
  "Cybersecurity",
  "Personal Projects",
  "English Learning",
  "Health & Fitness",
  "Personal Development",
  "Career",
  "Finance",
  "Other",
] as const;

export type TaskCategory = (typeof TASK_CATEGORIES)[number];

export const PRIORITIES: Priority[] = ["critical", "high", "medium", "low"];

export const PRIORITY_LABEL: Record<Priority, string> = {
  critical: "Critical",
  high: "High",
  medium: "Medium",
  low: "Low",
};

export const STATUS_LABEL: Record<TaskStatus, string> = {
  not_started: "Not Started",
  in_progress: "In Progress",
  completed: "Completed",
  blocked: "Blocked",
};

export const PERIOD_LABEL: Record<GoalPeriod, string> = {
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
  yearly: "Yearly",
  long_term: "Long-Term",
};

export interface User {
  id: string;
  email: string;
  name: string;
  timezone: string;
  avatarColor: string;
  createdAt: string;
}

export interface Preferences {
  theme: Theme;
  notifications: boolean;
  weekStartsOn: string;
  geminiModel: string;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  category: string;
  priority: Priority;
  status: TaskStatus;
  startDate: string | null;
  dueDate: string | null;
  estimatedHours: number | null;
  actualHours: number | null;
  completedAt: string | null;
  tags: string[];
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface Habit {
  id: string;
  name: string;
  icon: string;
  color: string;
  targetPerWeek: number;
  archived: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface HabitCompletion {
  id: string;
  habitId: string;
  date: string;
  createdAt: string;
}

export interface Goal {
  id: string;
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
  createdAt: string;
  updatedAt: string;
  milestones: GoalMilestone[];
}

export interface GoalMilestone {
  id: string;
  goalId: string;
  title: string;
  dueDate: string | null;
  completedAt: string | null;
  sortOrder: number;
}

export interface CheckIn {
  id: string;
  date: string;
  mood: number | null;
  energy: number | null;
  stress: number | null;
  sleepHours: number | null;
  sleepQuality: number | null;
  reflection: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardStats {
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  overdueTasks: number;
  completionRate: number;
  currentStreak: number;
  longestStreak: number;
  monthlyHabitConsistency: number;
  activeGoals: number;
  weeklyProductivityScore: number;
  todayCompletionRate: number;
}

export interface ActivityItem {
  id: string;
  type: "task" | "habit" | "goal" | "checkin";
  title: string;
  detail: string;
  at: string;
}

export interface DashboardPayload {
  stats: DashboardStats;
  todayPriorities: Task[];
  upcomingDeadlines: Task[];
  recentActivity: ActivityItem[];
  habitOverview: {
    habits: (Habit & { todayDone: boolean; weekRate: number })[];
    todayCompleted: number;
    todayTotal: number;
    weekRate: number;
    monthRate: number;
  };
  weeklyPerformance: { date: string; completed: number; created: number; habitRate: number }[];
  monthlyProgress: { month: string; taskCompletion: number; habitRate: number }[];
  goalOverview: {
    active: Goal[];
    completedCount: number;
    totalCount: number;
    avgProgress: number;
    byPeriod: { period: GoalPeriod; total: number; completed: number; progress: number }[];
  };
}
