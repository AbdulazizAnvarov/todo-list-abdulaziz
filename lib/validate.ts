import { z } from "zod";
import { TASK_CATEGORIES, GOAL_CATEGORIES } from "@/lib/types";

export const prioritySchema = z.enum(["critical", "high", "medium", "low"]);
export const statusSchema = z.enum(["not_started", "in_progress", "completed", "blocked"]);

const dateKey = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
  .or(z.null());

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(60),
  email: z.string().trim().email("Enter a valid email address").max(120),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  timezone: z.string().max(64).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").max(120),
  password: z.string().min(1, "Password is required").max(128),
});

export const taskSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(140),
  description: z.string().trim().max(4000).default(""),
  category: z.enum(TASK_CATEGORIES).default("Other"),
  priority: prioritySchema.default("medium"),
  status: statusSchema.default("not_started"),
  startDate: dateKey.optional().nullable(),
  dueDate: dateKey.optional().nullable(),
  estimatedHours: z.number().min(0).max(1000).nullable().optional(),
  actualHours: z.number().min(0).max(1000).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(24)).max(12).default([]),
  notes: z.string().trim().max(4000).default(""),
});

export const taskPatchSchema = taskSchema.partial();

export const habitSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
  icon: z.string().trim().min(1).max(8),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  targetPerWeek: z.number().int().min(1).max(7).default(7),
  archived: z.boolean().optional(),
});

export const completionSchema = z.object({
  habitId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  completed: z.boolean(),
});

export const goalSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(140),
  description: z.string().trim().max(4000).default(""),
  category: z.enum(GOAL_CATEGORIES).default("Personal Development"),
  period: z.enum(["daily", "weekly", "monthly", "yearly", "long_term"]).default("monthly"),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  targetDate: dateKey.optional().nullable(),
  priority: prioritySchema.default("medium"),
  currentValue: z.number().min(0).default(0),
  targetValue: z.number().min(0.0001, "Target must be greater than 0").default(100),
  status: z.enum(["active", "completed", "archived"]).optional(),
});

export const goalPatchSchema = goalSchema.partial();

export const milestoneSchema = z.object({
  title: z.string().trim().min(1, "Milestone title is required").max(140),
  dueDate: dateKey.optional().nullable(),
});

export const checkinSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  mood: z.number().int().min(1).max(5).nullable().optional(),
  energy: z.number().int().min(1).max(5).nullable().optional(),
  stress: z.number().int().min(1).max(5).nullable().optional(),
  sleepHours: z.number().min(0).max(24).nullable().optional(),
  sleepQuality: z.number().int().min(1).max(5).nullable().optional(),
  reflection: z.string().trim().max(4000).default(""),
  notes: z.string().trim().max(4000).default(""),
});

export const preferencesSchema = z.object({
  theme: z.enum(["dark", "light", "system"]).optional(),
  notifications: z.boolean().optional(),
  weekStartsOn: z.enum(["monday", "sunday"]).optional(),
  geminiModel: z.string().trim().min(1).max(80).optional(),
});

export const profileSchema = z.object({
  name: z.string().trim().min(2).max(60),
  timezone: z.string().trim().min(1).max(64),
});

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8, "At least 8 characters").max(128),
});

export function parse<S extends z.ZodTypeAny>(
  schema: S,
  data: unknown
): { data: z.output<S> | null; error: string | null } {
  const result = schema.safeParse(data);
  if (!result.success) {
    return { data: null, error: result.error.issues[0]?.message ?? "Invalid input" };
  }
  return { data: result.data, error: null };
}
