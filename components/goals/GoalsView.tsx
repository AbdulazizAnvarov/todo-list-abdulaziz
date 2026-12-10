"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  CheckCircle2,
  ChevronRight,
  Circle,
  Flag,
  Milestone,
  MoreHorizontal,
  Pencil,
  Plus,
  Target,
  Trash2,
  Trophy,
} from "lucide-react";
import { apiFetch, cn } from "@/lib/client";
import { Badge, priorityTone } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input, Select, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { Progress } from "@/components/ui/Progress";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState, useToast } from "@/components/ui/Toast";
import { formatDate } from "@/lib/dates";
import {
  GOAL_CATEGORIES,
  PERIOD_LABEL,
  PRIORITIES,
  PRIORITY_LABEL,
  type Goal,
  type GoalMilestone,
  type GoalPeriod,
  type GoalStatus,
  type Priority,
} from "@/lib/types";

const PERIODS: (GoalPeriod | "all")[] = ["all", "daily", "weekly", "monthly", "yearly", "long_term"];

export function GoalsView() {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<GoalPeriod | "all">("all");
  const [statusFilter, setStatusFilter] = useState<"active" | "completed" | "archived" | "all">("active");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Goal | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Goal | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const toast = useToast();

  const load = async () => {
    try {
      const result = await apiFetch<{ goals: Goal[] }>("/api/goals");
      setGoals(result.goals);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not load goals", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const detail = goals.find((g) => g.id === detailId) ?? null;

  const visible = goals.filter((g) => {
    if (period !== "all" && g.period !== period) return false;
    if (statusFilter === "active" && g.status !== "active") return false;
    if (statusFilter === "completed" && g.status !== "completed") return false;
    if (statusFilter === "archived" && g.status !== "archived") return false;
    return true;
  });

  const stats = useMemo(() => {
    const active = goals.filter((g) => g.status === "active");
    const completed = goals.filter((g) => g.status === "completed");
    const avg = goals.length
      ? Math.round(goals.reduce((s, g) => s + progressOf(g), 0) / goals.length)
      : 0;
    return { active: active.length, completed: completed.length, total: goals.length, avg };
  }, [goals]);

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(deleting.id);
    try {
      await apiFetch(`/api/goals/${deleting.id}`, { method: "DELETE" });
      toast("Goal deleted");
      setDeleting(null);
      setDetailId(null);
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not delete goal", "error");
    } finally {
      setBusy(null);
    }
  };

  const setGoalStatus = async (goal: Goal, status: GoalStatus) => {
    setBusy(goal.id);
    try {
      await apiFetch(`/api/goals/${goal.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      toast(status === "completed" ? "Goal completed" : status === "archived" ? "Goal archived" : "Goal reactivated");
      setDetailId(null);
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not update goal", "error");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {PERIODS.map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={cn(
                "rounded-lg border px-3 py-1.5 text-xs font-medium transition-all",
                period === p
                  ? "border-teal-500/30 bg-teal-500/10 text-accent"
                  : "border-transparent text-muted hover:bg-soft hover:text-ink"
              )}
            >
              {p === "all" ? "All periods" : PERIOD_LABEL[p]}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="w-36"
            aria-label="Filter by status"
          >
            <option value="active">Active</option>
            <option value="completed">Completed</option>
            <option value="archived">Archived</option>
            <option value="all">All statuses</option>
          </Select>
          <Button
            size="sm"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> New goal
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="glass-card p-5">
          <p className="text-xs text-muted">Active goals</p>
          <p className="mt-1 text-3xl font-semibold tabular-nums">{stats.active}</p>
          <p className="mt-1 text-xs text-muted">Across all periods</p>
        </div>
        <div className="glass-card p-5">
          <p className="text-xs text-muted">Completed</p>
          <p className="mt-1 text-3xl font-semibold tabular-nums">{stats.completed}</p>
          <p className="mt-1 text-xs text-muted">Of {stats.total} goals created</p>
        </div>
        <div className="glass-card p-5">
          <p className="text-xs text-muted">Average progress</p>
          <p className="mt-1 text-3xl font-semibold tabular-nums">{stats.avg}%</p>
          <Progress value={stats.avg} size="sm" className="mt-3" />
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-56" />
          <Skeleton className="h-56" />
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={<Target className="h-5 w-5" />}
          title={goals.length === 0 ? "No goals yet" : "No goals in this view"}
          description="Define what success looks like and break it into milestones."
          className="py-16"
          action={
            <Button
              size="sm"
              onClick={() => {
                setEditing(null);
                setModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> Create goal
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <AnimatePresence initial={false}>
            {visible.map((goal) => {
              const pct = progressOf(goal);
              const doneMilestones = goal.milestones.filter((m) => m.completedAt).length;
              return (
                <motion.div
                  key={goal.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  className="glass-card glass-card-hover flex flex-col p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="blue">{PERIOD_LABEL[goal.period]}</Badge>
                        <Badge tone={priorityTone(goal.priority)}>{PRIORITY_LABEL[goal.priority]}</Badge>
                        {goal.status === "completed" && (
                          <Badge tone="green">
                            <Check className="h-3 w-3" /> Completed
                          </Badge>
                        )}
                      </div>
                      <h3 className="mt-2 truncate text-base font-semibold tracking-tight">{goal.title}</h3>
                      <p className="mt-0.5 text-xs text-muted">{goal.category}</p>
                    </div>
                    <button
                      onClick={() => setDetailId(goal.id)}
                      className="rounded-lg p-1.5 text-muted transition-colors hover:bg-soft hover:text-ink focus-ring"
                      aria-label={`Open ${goal.title}`}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>

                  <p className="mt-3 line-clamp-2 min-h-[32px] text-xs leading-relaxed text-muted">
                    {goal.description || "No description."}
                  </p>

                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted">Progress</span>
                      <span className="font-semibold tabular-nums text-ink">
                        {pct}% <span className="font-normal text-muted">· {goal.currentValue}/{goal.targetValue}</span>
                      </span>
                    </div>
                    <Progress value={pct} className="mt-2" />
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-3 text-xs text-muted">
                    <span className="flex items-center gap-1.5">
                      <Milestone className="h-3.5 w-3.5" />
                      {doneMilestones}/{goal.milestones.length} milestones
                    </span>
                    <span>{goal.targetDate ? `Target ${formatDate(goal.targetDate, { year: "numeric" })}` : "No target date"}</span>
                  </div>

                  <div className="mt-3 flex gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      className="flex-1"
                      onClick={() => setDetailId(goal.id)}
                    >
                      <Pencil className="h-3.5 w-3.5" /> Manage
                    </Button>
                    {goal.status === "active" && (
                      <Button size="sm" variant="ghost" onClick={() => setGoalStatus(goal, "completed")}>
                        <CheckCircle2 className="h-3.5 w-3.5" /> Complete
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setDeleting(goal)}
                      aria-label={`Delete ${goal.title}`}
                      className="text-muted hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      <GoalModal
        open={modalOpen}
        goal={editing}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        onSaved={() => {
          setModalOpen(false);
          setEditing(null);
          load();
        }}
      />

      <GoalDetail
        goal={detail}
        onClose={() => setDetailId(null)}
        onChanged={load}
        onEdit={(g) => {
          setEditing(g);
          setModalOpen(true);
          setDetailId(null);
        }}
        onStatus={setGoalStatus}
        busy={busy}
      />

      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete goal"
        description="Milestones and progress history will be removed."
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
            Delete goal
          </Button>
        </div>
      </Modal>
    </div>
  );
}

function progressOf(goal: Goal): number {
  if (goal.targetValue <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((goal.currentValue / goal.targetValue) * 100)));
}

function GoalModal({
  open,
  goal,
  onClose,
  onSaved,
}: {
  open: boolean;
  goal: Goal | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = Boolean(goal?.id);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Personal Development");
  const [period, setPeriod] = useState<GoalPeriod>("monthly");
  const [startDate, setStartDate] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [priority, setPriority] = useState<Priority>("medium");
  const [currentValue, setCurrentValue] = useState("0");
  const [targetValue, setTargetValue] = useState("100");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (goal) {
      setTitle(goal.title);
      setDescription(goal.description);
      setCategory(goal.category);
      setPeriod(goal.period);
      setStartDate(goal.startDate);
      setTargetDate(goal.targetDate ?? "");
      setPriority(goal.priority);
      setCurrentValue(String(goal.currentValue));
      setTargetValue(String(goal.targetValue));
    } else {
      setTitle("");
      setDescription("");
      setCategory("Personal Development");
      setPeriod("monthly");
      setStartDate(new Date().toISOString().slice(0, 10));
      setTargetDate("");
      setPriority("medium");
      setCurrentValue("0");
      setTargetValue("100");
    }
  }, [open, goal]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Title is required");
      return;
    }
    if (Number(targetValue) <= 0) {
      setError("Target value must be greater than zero");
      return;
    }
    if (targetDate && targetDate < startDate) {
      setError("Target date cannot be before the start date");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await apiFetch(isEdit ? `/api/goals/${goal!.id}` : "/api/goals", {
        method: isEdit ? "PATCH" : "POST",
        body: JSON.stringify({
          title: title.trim(),
          description,
          category,
          period,
          startDate,
          targetDate: targetDate || null,
          priority,
          currentValue: Number(currentValue) || 0,
          targetValue: Number(targetValue),
        }),
      });
      toast(isEdit ? "Goal updated" : "Goal created");
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save goal");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? "Edit goal" : "New goal"}
      description={isEdit ? "Adjust the target or the current progress." : "Make it specific and measurable."}
      size="lg"
    >
      <form onSubmit={submit} className="space-y-4">
        <Input
          label="Goal title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Reach B2 English by June"
          autoFocus
        />
        <Textarea
          label="Description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Why does this goal matter? What does done look like?"
          rows={3}
        />
        <div className="grid gap-4 sm:grid-cols-3">
          <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
            {GOAL_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
          <Select label="Period" value={period} onChange={(e) => setPeriod(e.target.value as GoalPeriod)}>
            {PERIODS.filter((p) => p !== "all").map((p) => (
              <option key={p} value={p}>
                {PERIOD_LABEL[p]}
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
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Start date" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
          <Input label="Target date" type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Current value"
            type="number"
            min="0"
            step="any"
            value={currentValue}
            onChange={(e) => setCurrentValue(e.target.value)}
          />
          <Input
            label="Target value"
            type="number"
            min="0"
            step="any"
            value={targetValue}
            onChange={(e) => setTargetValue(e.target.value)}
          />
        </div>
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
            {isEdit ? "Save changes" : "Create goal"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function GoalDetail({
  goal,
  onClose,
  onChanged,
  onEdit,
  onStatus,
  busy,
}: {
  goal: Goal | null;
  onClose: () => void;
  onChanged: () => void;
  onEdit: (goal: Goal) => void;
  onStatus: (goal: Goal, status: GoalStatus) => void;
  busy: string | null;
}) {
  const [progress, setProgress] = useState("");
  const [milestoneTitle, setMilestoneTitle] = useState("");
  const [milestoneDate, setMilestoneDate] = useState("");
  const [savingProgress, setSavingProgress] = useState(false);
  const [addingMilestone, setAddingMilestone] = useState(false);
  const toast = useToast();

  useEffect(() => {
    if (goal) setProgress(String(goal.currentValue));
  }, [goal]);

  const saveProgress = async () => {
    if (!goal) return;
    setSavingProgress(true);
    try {
      await apiFetch(`/api/goals/${goal.id}`, {
        method: "PATCH",
        body: JSON.stringify({ currentValue: Number(progress) || 0 }),
      });
      toast("Progress updated");
      onChanged();
      onClose();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not update progress", "error");
    } finally {
      setSavingProgress(false);
    }
  };

  const addMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goal || !milestoneTitle.trim()) return;
    setAddingMilestone(true);
    try {
      await apiFetch(`/api/goals/${goal.id}/milestones`, {
        method: "POST",
        body: JSON.stringify({ title: milestoneTitle.trim(), dueDate: milestoneDate || null }),
      });
      setMilestoneTitle("");
      setMilestoneDate("");
      toast("Milestone added");
      onChanged();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not add milestone", "error");
    } finally {
      setAddingMilestone(false);
    }
  };

  const toggleMilestone = async (milestone: GoalMilestone) => {
    if (!goal) return;
    try {
      await apiFetch(`/api/goals/milestones/${milestone.id}`, {
        method: "PATCH",
        body: JSON.stringify({ completed: !milestone.completedAt }),
      });
      onChanged();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not update milestone", "error");
    }
  };

  const deleteMilestone = async (milestone: GoalMilestone) => {
    try {
      await apiFetch(`/api/goals/milestones/${milestone.id}`, { method: "DELETE" });
      toast("Milestone removed");
      onChanged();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not remove milestone", "error");
    }
  };

  if (!goal) return null;
  const pct = progressOf(goal);

  return (
    <Modal open={Boolean(goal)} onClose={onClose} title={goal.title} description={goal.description || undefined} size="lg">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="blue">{PERIOD_LABEL[goal.period]}</Badge>
          <Badge tone={priorityTone(goal.priority)}>{PRIORITY_LABEL[goal.priority]}</Badge>
          <Badge tone={goal.status === "completed" ? "green" : goal.status === "archived" ? "slate" : "teal"}>
            {goal.status === "completed" ? "Completed" : goal.status === "archived" ? "Archived" : "Active"}
          </Badge>
          {goal.targetDate && (
            <span className="text-xs text-muted">Target {formatDate(goal.targetDate, { year: "numeric" })}</span>
          )}
        </div>

        <div className="rounded-xl border border-line bg-soft/40 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted">Overall progress</span>
            <span className="text-sm font-semibold tabular-nums">{pct}%</span>
          </div>
          <Progress value={pct} className="mt-2" />
          <div className="mt-3 flex items-center gap-2">
            <Input
              type="number"
              min="0"
              step="any"
              value={progress}
              onChange={(e) => setProgress(e.target.value)}
              className="w-28"
              aria-label="Current value"
            />
            <span className="text-xs text-muted">of {goal.targetValue}</span>
            <Button size="sm" onClick={saveProgress} loading={savingProgress} className="ml-auto">
              Update progress
            </Button>
          </div>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <h4 className="text-sm font-semibold">Milestones</h4>
            <span className="text-xs text-muted">
              {goal.milestones.filter((m) => m.completedAt).length}/{goal.milestones.length} done
            </span>
          </div>
          <div className="space-y-2">
            {goal.milestones.length === 0 && (
              <p className="rounded-xl border border-dashed border-line px-4 py-4 text-center text-xs text-muted">
                No milestones yet. Break this goal into steps below.
              </p>
            )}
            {goal.milestones.map((m) => (
              <div key={m.id} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2">
                <input
                  type="checkbox"
                  className="check"
                  checked={Boolean(m.completedAt)}
                  onChange={() => toggleMilestone(m)}
                  aria-label={`Complete ${m.title}`}
                />
                <div className="min-w-0 flex-1">
                  <p className={cn("text-sm", m.completedAt && "text-muted line-through")}>{m.title}</p>
                  {m.dueDate && <p className="text-[11px] text-muted">Due {formatDate(m.dueDate)}</p>}
                </div>
                <button
                  onClick={() => deleteMilestone(m)}
                  className="rounded-lg p-1.5 text-muted hover:text-red-400 focus-ring"
                  aria-label={`Delete ${m.title}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
          <form onSubmit={addMilestone} className="mt-3 flex gap-2">
            <Input
              value={milestoneTitle}
              onChange={(e) => setMilestoneTitle(e.target.value)}
              placeholder="Add a milestone..."
              className="flex-1"
            />
            <Input type="date" value={milestoneDate} onChange={(e) => setMilestoneDate(e.target.value)} className="w-36" aria-label="Milestone due date" />
            <Button type="submit" size="md" loading={addingMilestone} aria-label="Add milestone">
              <Plus className="h-4 w-4" />
            </Button>
          </form>
        </div>

        <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
          <Button variant="secondary" onClick={() => onEdit(goal)}>
            <Pencil className="h-4 w-4" /> Edit goal
          </Button>
          {goal.status === "active" ? (
            <>
              <Button variant="ghost" onClick={() => onStatus(goal, "archived")}>
                Archive
              </Button>
              <Button onClick={() => onStatus(goal, "completed")} loading={busy === goal.id}>
                <Trophy className="h-4 w-4" /> Mark complete
              </Button>
            </>
          ) : (
            <Button variant="ghost" onClick={() => onStatus(goal, "active")}>
              Reactivate
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
