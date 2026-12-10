import { NextRequest } from "next/server";
import { requireUser } from "@/lib/auth";
import { dateKeyInTz } from "@/lib/dates";
import { fail, handleError, ok, readJson } from "@/lib/api";
import { createTask, listTasks } from "@/lib/repository";
import type { Priority, Task, TaskStatus } from "@/lib/types";
import { parse, taskPatchSchema, taskSchema } from "@/lib/validate";

export const dynamic = "force-dynamic";

function filterTasks(tasks: Task[], view: string, today: string): Task[] {
  const open = (t: Task) => t.status !== "completed";
  switch (view) {
    case "today":
      return tasks.filter((t) => open(t) && (t.dueDate === today || t.startDate === today));
    case "upcoming":
      return tasks.filter((t) => open(t) && t.dueDate && t.dueDate > today);
    case "week":
      return tasks.filter(
        (t) => open(t) && t.dueDate && t.dueDate >= today && t.dueDate <= addDays(today, 7)
      );
    case "high_priority":
      return tasks.filter((t) => open(t) && (t.priority === "critical" || t.priority === "high"));
    case "overdue":
      return tasks.filter((t) => open(t) && t.dueDate && t.dueDate < today);
    case "completed":
      return tasks.filter((t) => t.status === "completed");
    default:
      return tasks;
  }
}

function addDays(key: string, days: number): string {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function priorityRank(p: Priority): number {
  return { critical: 0, high: 1, medium: 2, low: 3 }[p] ?? 9;
}

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser();
    const today = dateKeyInTz(user.timezone);
    const all = listTasks(user.id);
    const params = req.nextUrl.searchParams;
    const view = params.get("view") || "all";
    const search = (params.get("search") || "").toLowerCase();
    const category = params.get("category") || "";
    const priority = params.get("priority") || "";
    const status = params.get("status") || "";
    const sort = params.get("sort") || "due";

    let tasks = filterTasks(all, view, today);
    if (search) {
      tasks = tasks.filter((t) =>
        [t.title, t.description, t.notes, ...t.tags].join(" ").toLowerCase().includes(search)
      );
    }
    if (category) tasks = tasks.filter((t) => t.category === category);
    if (priority) tasks = tasks.filter((t) => t.priority === priority);
    if (status) tasks = tasks.filter((t) => t.status === (status as TaskStatus));

    tasks = tasks.sort((a, b) => {
      if (sort === "priority") {
        return priorityRank(a.priority) - priorityRank(b.priority) || cmpDate(a.dueDate, b.dueDate);
      }
      if (sort === "created") return b.createdAt.localeCompare(a.createdAt);
      if (sort === "alpha") return a.title.localeCompare(b.title);
      if (sort === "status") return a.status.localeCompare(b.status);
      return cmpDate(a.dueDate, b.dueDate) || priorityRank(a.priority) - priorityRank(b.priority);
    });

    const counts = {
      all: all.length,
      today: filterTasks(all, "today", today).length,
      upcoming: filterTasks(all, "upcoming", today).length,
      week: filterTasks(all, "week", today).length,
      high_priority: filterTasks(all, "high_priority", today).length,
      overdue: filterTasks(all, "overdue", today).length,
      completed: all.filter((t) => t.status === "completed").length,
    };

    return ok({ tasks, counts, today });
  } catch (error) {
    return handleError(error);
  }
}

function cmpDate(a: string | null, b: string | null): number {
  if (!a && !b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  return a.localeCompare(b);
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    const body = await readJson(req);
    const { data, error } = parse(taskSchema, body);
    if (!data) return fail(error || "Invalid input");
    const task = createTask(user.id, {
      ...data,
      startDate: data.startDate ?? null,
      dueDate: data.dueDate ?? null,
      estimatedHours: data.estimatedHours ?? null,
      actualHours: data.actualHours ?? null,
    });
    return ok({ task }, 201);
  } catch (error) {
    return handleError(error);
  }
}
