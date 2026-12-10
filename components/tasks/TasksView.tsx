"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  Filter,
  LayoutList,
  ListFilter,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { apiFetch, cn, useApi, useMounted } from "@/lib/client";
import { Badge, priorityTone, statusTone } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input, Select, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState, useToast } from "@/components/ui/Toast";
import { addDays, daysInMonth, formatDate, monthDays, shiftMonth } from "@/lib/dates";
import {
  PRIORITIES,
  PRIORITY_LABEL,
  STATUS_LABEL,
  TASK_CATEGORIES,
  type Priority,
  type Task,
  type TaskStatus,
} from "@/lib/types";

const VIEWS = [
  { key: "all", label: "All tasks" },
  { key: "today", label: "Today" },
  { key: "upcoming", label: "Upcoming" },
  { key: "week", label: "This week" },
  { key: "high_priority", label: "High priority" },
  { key: "overdue", label: "Overdue" },
  { key: "completed", label: "Completed" },
];

interface TasksPayload {
  tasks: Task[];
  counts: Record<string, number>;
  today: string;
}

export function TasksView({ initialView, openNew }: { initialView?: string; openNew?: boolean }) {
  const [view, setView] = useState(initialView || "all");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [category, setCategory] = useState("");
  const [priority, setPriority] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("due");
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(Boolean(openNew));
  const [editing, setEditing] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState<Task | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const toast = useToast();

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(search), 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (openNew) setModalOpen(true);
  }, [openNew]);

  const query = useMemo(() => {
    const params = new URLSearchParams({ view, sort });
    if (debounced) params.set("search", debounced);
    if (category) params.set("category", category);
    if (priority) params.set("priority", priority);
    if (status) params.set("status", status);
    return params.toString();
  }, [view, sort, debounced, category, priority, status]);

  const { data, loading, refetch } = useApi<TasksPayload>(`/api/tasks?${query}`);

  const toggleComplete = async (task: Task) => {
    setBusy(task.id);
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
      setBusy(null);
    }
  };

  const changePriority = async (task: Task, next: Priority) => {
    if (next === task.priority) return;
    setBusy(task.id);
    try {
      await apiFetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        body: JSON.stringify({ priority: next }),
      });
      toast("Priority updated");
      await refetch();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not update priority", "error");
    } finally {
      setBusy(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(deleting.id);
    try {
      await apiFetch(`/api/tasks/${deleting.id}`, { method: "DELETE" });
      toast("Task deleted");
      setDeleting(null);
      await refetch();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not delete task", "error");
    } finally {
      setBusy(null);
    }
  };

  const tasks = data?.tasks ?? [];
  const counts = data?.counts;
  const today = data?.today;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {VIEWS.map((v) => (
            <button
              key={v.key}
              onClick={() => setView(v.key)}
              className={cn(
                "rounded-lg border px-3 py-1.5 text-xs font-medium transition-all",
                view === v.key
                  ? "border-teal-500/30 bg-teal-500/10 text-accent"
                  : "border-transparent text-muted hover:bg-soft hover:text-ink"
              )}
            >
              {v.label}
              {counts && (
                <span className={cn("ml-1.5 tabular-nums", view === v.key ? "text-accent" : "text-muted/70")}>
                  {counts[v.key]}
                </span>
              )}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant={calendarOpen ? "primary" : "secondary"}
            size="sm"
            onClick={() => setCalendarOpen((v) => !v)}
          >
            {calendarOpen ? <LayoutList className="h-4 w-4" /> : <CalendarDays className="h-4 w-4" />}
            {calendarOpen ? "List" : "Calendar"}
          </Button>
          <Button size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" /> New task
          </Button>
        </div>
      </div>

      <div className="glass-card flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks, notes or tags..."
            className="field pl-9"
            aria-label="Search tasks"
          />
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <Select value={category} onChange={(e) => setCategory(e.target.value)} className="sm:w-40">
            <option value="">All categories</option>
            {TASK_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
          <Select value={priority} onChange={(e) => setPriority(e.target.value)} className="sm:w-36">
            <option value="">All priorities</option>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {PRIORITY_LABEL[p]}
              </option>
            ))}
          </Select>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} className="sm:w-36">
            <option value="">All statuses</option>
            {(Object.keys(STATUS_LABEL) as TaskStatus[]).map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </Select>
          <Select value={sort} onChange={(e) => setSort(e.target.value)} className="sm:w-40">
            <option value="due">Sort: due date</option>
            <option value="priority">Sort: priority</option>
            <option value="created">Sort: newest</option>
            <option value="alpha">Sort: A–Z</option>
            <option value="status">Sort: status</option>
          </Select>
        </div>
      </div>

      {calendarOpen ? (
        <CalendarView
          tasks={tasks}
          today={today}
          onCreate={(date) => {
            setEditing({ ...(emptyTask()), dueDate: date });
            setModalOpen(true);
          }}
          onEdit={(task) => {
            setEditing(task);
            setModalOpen(true);
          }}
        />
      ) : loading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </div>
      ) : tasks.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="h-5 w-5" />}
          title={search || category || priority || status ? "No tasks match these filters" : "No tasks yet"}
          description={
            search || category || priority || status
              ? "Try adjusting the search or filters."
              : "Create your first task and start planning your day."
          }
          action={
            <Button size="sm" onClick={() => setModalOpen(true)}>
              <Plus className="h-4 w-4" /> New task
            </Button>
          }
          className="py-16"
        />
      ) : (
        <div className="glass-card divide-y divide-line overflow-hidden">
          <AnimatePresence initial={false}>
            {tasks.map((task) => (
              <motion.div
                key={task.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, height: 0 }}
                className="group flex flex-col gap-3 px-4 py-3 transition-colors hover:bg-soft/40 sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <input
                    type="checkbox"
                    className="check mt-0.5"
                    checked={task.status === "completed"}
                    disabled={busy === task.id}
                    onChange={() => toggleComplete(task)}
                    aria-label={`Complete ${task.title}`}
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p
                        className={cn(
                          "truncate text-sm font-medium",
                          task.status === "completed" && "text-muted line-through"
                        )}
                      >
                        {task.title}
                      </p>
                      {task.tags.slice(0, 3).map((tag) => (
                        <span key={tag} className="rounded bg-soft px-1.5 py-0.5 text-[10px] text-muted">
                          #{tag}
                        </span>
                      ))}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
                      <span>{task.category}</span>
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {task.actualHours ?? task.estimatedHours ?? 0}h
                        {task.actualHours != null && task.estimatedHours != null && task.estimatedHours > 0
                          ? ` / est ${task.estimatedHours}h`
                          : ""}
                      </span>
                      {task.dueDate && (
                        <span
                          className={cn(
                            "flex items-center gap-1",
                            task.status !== "completed" && task.dueDate < (today ?? "") && "text-red-400"
                          )}
                        >
                          <AlertTriangle className="h-3 w-3" />
                          {formatDate(task.dueDate, { year: "numeric" })}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                  <select
                    value={task.priority}
                    onChange={(e) => changePriority(task, e.target.value as Priority)}
                    disabled={busy === task.id}
                    aria-label={`Priority for ${task.title}`}
                    className="rounded-md border border-line bg-soft px-2 py-1 text-[11px] text-ink focus-ring"
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {PRIORITY_LABEL[p]}
                      </option>
                    ))}
                  </select>
                  <Badge tone={statusTone(task.status)}>{STATUS_LABEL[task.status]}</Badge>
                  <button
                    onClick={() => {
                      setEditing(task);
                      setModalOpen(true);
                    }}
                    className="rounded-lg p-1.5 text-muted transition-colors hover:bg-card hover:text-ink focus-ring"
                    aria-label={`Edit ${task.title}`}
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => setDeleting(task)}
                    className="rounded-lg p-1.5 text-muted transition-colors hover:bg-card hover:text-red-400 focus-ring"
                    aria-label={`Delete ${task.title}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      <TaskModal
        open={modalOpen}
        task={editing}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        onSaved={() => {
          setModalOpen(false);
          setEditing(null);
          refetch();
        }}
      />

      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete task"
        description="This action cannot be undone."
        size="sm"
      >
        <p className="text-sm text-muted">
          Delete <span className="font-medium text-ink">{deleting?.title}</span>?
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setDeleting(null)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={confirmDelete} loading={Boolean(deleting && busy === deleting.id)}>
            Delete task
          </Button>
        </div>
      </Modal>
    </div>
  );
}

function emptyTask(): Task {
  return {
    id: "",
    title: "",
    description: "",
    category: "Other",
    priority: "medium",
    status: "not_started",
    startDate: null,
    dueDate: null,
    estimatedHours: null,
    actualHours: null,
    completedAt: null,
    tags: [],
    notes: "",
    createdAt: "",
    updatedAt: "",
  };
}

function TaskModal({
  open,
  task,
  onClose,
  onSaved,
}: {
  open: boolean;
  task: Task | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = Boolean(task?.id);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Other");
  const [priority, setPriority] = useState<Priority>("medium");
  const [status, setStatus] = useState<TaskStatus>("not_started");
  const [startDate, setStartDate] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [estimated, setEstimated] = useState("");
  const [actual, setActual] = useState("");
  const [tags, setTags] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (task) {
      setTitle(task.title);
      setDescription(task.description);
      setCategory(task.category);
      setPriority(task.priority);
      setStatus(task.status);
      setStartDate(task.startDate ?? "");
      setDueDate(task.dueDate ?? "");
      setEstimated(task.estimatedHours != null ? String(task.estimatedHours) : "");
      setActual(task.actualHours != null ? String(task.actualHours) : "");
      setTags(task.tags.join(", "));
      setNotes(task.notes);
    } else {
      setTitle("");
      setDescription("");
      setCategory("Other");
      setPriority("medium");
      setStatus("not_started");
      setStartDate("");
      setDueDate("");
      setEstimated("");
      setActual("");
      setTags("");
      setNotes("");
    }
  }, [open, task]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Title is required");
      return;
    }
    if (startDate && dueDate && dueDate < startDate) {
      setError("Due date cannot be before the start date");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = {
        title: title.trim(),
        description,
        category,
        priority,
        status,
        startDate: startDate || null,
        dueDate: dueDate || null,
        estimatedHours: estimated === "" ? null : Number(estimated),
        actualHours: actual === "" ? null : Number(actual),
        tags: tags
          .split(",")
          .map((t) => t.trim().replace(/^#/, ""))
          .filter(Boolean)
          .slice(0, 12),
        notes,
      };
      await apiFetch(isEdit ? `/api/tasks/${task!.id}` : "/api/tasks", {
        method: isEdit ? "PATCH" : "POST",
        body: JSON.stringify(payload),
      });
      toast(isEdit ? "Task updated" : "Task created");
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save task");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? "Edit task" : "New task"}
      description={isEdit ? "Update the details of this task." : "Capture what needs to be done."}
      size="lg"
    >
      <form onSubmit={submit} className="space-y-4">
        <Input
          label="Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Finish the security lab report"
          required
          autoFocus
        />
        <Textarea
          label="Description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Optional details, acceptance criteria or context..."
          rows={3}
        />
        <div className="grid gap-4 sm:grid-cols-3">
          <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
            {TASK_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
          <Select label="Priority" value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {PRIORITY_LABEL[p]}
              </option>
            ))}
          </Select>
          <Select label="Status" value={status} onChange={(e) => setStatus(e.target.value as TaskStatus)}>
            {(Object.keys(STATUS_LABEL) as TaskStatus[]).map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </Select>
        </div>
        <div className="grid gap-4 sm:grid-cols-4">
          <Input label="Start date" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          <Input label="Due date" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          <Input
            label="Estimated hours"
            type="number"
            min="0"
            step="0.25"
            value={estimated}
            onChange={(e) => setEstimated(e.target.value)}
            placeholder="2"
          />
          <Input
            label="Actual hours"
            type="number"
            min="0"
            step="0.25"
            value={actual}
            onChange={(e) => setActual(e.target.value)}
            placeholder="1.5"
          />
        </div>
        <Input
          label="Tags"
          value={tags}
          onChange={(e) => setTags(e.target.value)}
          placeholder="security, lab, urgent"
          hint="Separate tags with commas."
        />
        <Textarea label="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Anything else..." rows={2} />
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
            {isEdit ? "Save changes" : "Create task"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function CalendarView({
  tasks,
  today,
  onCreate,
  onEdit,
}: {
  tasks: Task[];
  today?: string;
  onCreate: (date: string) => void;
  onEdit: (task: Task) => void;
}) {
  const [month, setMonth] = useState((today ?? new Date().toISOString().slice(0, 10)).slice(0, 7));
  const days = monthDays(month);
  const firstWeekday = (new Date(`${days[0]}T12:00:00Z`).getUTCDay() + 6) % 7;
  const byDate = new Map<string, Task[]>();
  for (const task of tasks) {
    if (!task.dueDate) continue;
    const list = byDate.get(task.dueDate) ?? [];
    list.push(task);
    byDate.set(task.dueDate, list);
  }
  const total = daysInMonth(month);

  return (
    <div className="glass-card p-4">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-semibold capitalize">
          {new Date(`${month}-01T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric" })}
        </h3>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Previous month">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Next month">
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold uppercase tracking-wide text-muted">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
          <div key={d} className="py-1">
            {d}
          </div>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {Array.from({ length: firstWeekday }).map((_, i) => (
          <div key={`pad-${i}`} />
        ))}
        {days.map((date) => {
          const list = byDate.get(date) ?? [];
          const isToday = date === today;
          const isPast = date < (today ?? "");
          return (
            <button
              key={date}
              onClick={() => onCreate(date)}
              className={cn(
                "min-h-[84px] rounded-lg border border-transparent p-1.5 text-left transition-colors hover:border-line hover:bg-soft/60 sm:min-h-[104px]",
                isToday && "border-teal-500/40 bg-teal-500/[0.06]"
              )}
            >
              <span
                className={cn(
                  "flex h-6 w-6 items-center justify-center rounded-full text-[11px] tabular-nums",
                  isToday ? "accent-gradient font-semibold text-white" : isPast ? "text-muted/60" : "text-ink"
                )}
              >
                {Number(date.slice(8, 10))}
              </span>
              <div className="mt-1 space-y-1">
                {list.slice(0, 2).map((task) => (
                  <div
                    key={task.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      onEdit(task);
                    }}
                    className={cn(
                      "truncate rounded px-1 py-0.5 text-[9px] font-medium",
                      task.status === "completed"
                        ? "bg-emerald-500/10 text-emerald-300 line-through"
                        : task.priority === "critical"
                          ? "bg-red-500/15 text-red-300"
                          : task.priority === "high"
                            ? "bg-amber-500/15 text-accent-amber"
                            : "bg-blue-500/15 text-blue-300"
                    )}
                  >
                    {task.title}
                  </div>
                ))}
                {list.length > 2 && (
                  <p className="px-1 text-[9px] text-muted">+{list.length - 2} more</p>
                )}
              </div>
            </button>
          );
        })}
        {Array.from({ length: (7 - ((firstWeekday + total) % 7)) % 7 }).map((_, i) => (
          <div key={`end-${i}`} />
        ))}
      </div>
      <p className="mt-3 text-[11px] text-muted">Click a day to create a task on that date.</p>
    </div>
  );
}
