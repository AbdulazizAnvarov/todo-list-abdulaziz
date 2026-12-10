"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { CloudMoon, HeartPulse, NotebookPen, Save, Sparkles, TrendingUp } from "lucide-react";
import { apiFetch, cn } from "@/lib/client";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/Field";
import { Progress } from "@/components/ui/Progress";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState, useToast } from "@/components/ui/Toast";
import { TrendChart } from "@/components/charts/Charts";
import { formatDate } from "@/lib/dates";
import type { CheckIn } from "@/lib/types";

const MOODS = [
  { value: 1, emoji: "😞", label: "Awful" },
  { value: 2, emoji: "😕", label: "Low" },
  { value: 3, emoji: "😐", label: "Okay" },
  { value: 4, emoji: "🙂", label: "Good" },
  { value: 5, emoji: "😄", label: "Great" },
];

const ENERGY = [
  { value: 1, label: "Drained" },
  { value: 2, label: "Low" },
  { value: 3, label: "Steady" },
  { value: 4, label: "Strong" },
  { value: 5, label: "Energized" },
];

const STRESS = [
  { value: 1, label: "Calm" },
  { value: 2, label: "Relaxed" },
  { value: 3, label: "Neutral" },
  { value: 4, label: "Tense" },
  { value: 5, label: "Stressed" },
];

const SLEEP_QUALITY = [
  { value: 1, label: "Poor" },
  { value: 2, label: "Restless" },
  { value: 3, label: "Fair" },
  { value: 4, label: "Good" },
  { value: 5, label: "Excellent" },
];

export function WellnessView({ today }: { today: string }) {
  const [checkIns, setCheckIns] = useState<CheckIn[]>([]);
  const [loading, setLoading] = useState(true);
  const [mood, setMood] = useState<number | null>(null);
  const [energy, setEnergy] = useState<number | null>(null);
  const [stress, setStress] = useState<number | null>(null);
  const [sleepHours, setSleepHours] = useState(7);
  const [sleepQuality, setSleepQuality] = useState<number | null>(null);
  const [reflection, setReflection] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedToday, setSavedToday] = useState(false);
  const toast = useToast();

  const load = async () => {
    try {
      const result = await apiFetch<{ checkIns: CheckIn[] }>("/api/checkins");
      setCheckIns(result.checkIns);
      const todayCheck = result.checkIns.find((c) => c.date === today);
      if (todayCheck) {
        setMood(todayCheck.mood);
        setEnergy(todayCheck.energy);
        setStress(todayCheck.stress);
        setSleepHours(todayCheck.sleepHours ?? 7);
        setSleepQuality(todayCheck.sleepQuality);
        setReflection(todayCheck.reflection);
        setNotes(todayCheck.notes);
        setSavedToday(true);
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not load check-ins", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today]);

  const save = async () => {
    setSaving(true);
    try {
      await apiFetch("/api/checkins", {
        method: "POST",
        body: JSON.stringify({
          date: today,
          mood,
          energy,
          stress,
          sleepHours,
          sleepQuality,
          reflection,
          notes,
        }),
      });
      toast("Check-in saved");
      setSavedToday(true);
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not save check-in", "error");
    } finally {
      setSaving(false);
    }
  };

  const averages = useMemo(() => {
    const recent = checkIns.slice(0, 7);
    const avg = (key: "mood" | "energy" | "stress" | "sleepHours") => {
      const values = recent.map((c) => c[key]).filter((v): v is number => v !== null);
      return values.length ? Math.round((values.reduce((s, v) => s + v, 0) / values.length) * 10) / 10 : null;
    };
    return {
      mood: avg("mood"),
      energy: avg("energy"),
      stress: avg("stress"),
      sleep: avg("sleepHours"),
      count: recent.length,
    };
  }, [checkIns]);

  const trendData = useMemo(
    () =>
      [...checkIns]
        .reverse()
        .slice(-30)
        .map((c) => ({
          date: c.date,
          mood: c.mood,
          energy: c.energy,
          stress: c.stress,
        })),
    [checkIns]
  );

  const sleepData = useMemo(
    () =>
      [...checkIns]
        .reverse()
        .slice(-30)
        .map((c) => ({ date: c.date, sleepHours: c.sleepHours })),
    [checkIns]
  );

  return (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-12">
        <section className="glass-card p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold">Daily check-in</h3>
              <p className="mt-0.5 text-xs text-muted">How are you feeling today? Private to you.</p>
            </div>
            {savedToday && (
              <span className="flex items-center gap-1 rounded-full border border-teal-500/25 bg-teal-500/10 px-2.5 py-1 text-[11px] font-medium text-accent">
                <Sparkles className="h-3 w-3" /> Saved
              </span>
            )}
          </div>

          <div className="mt-5 space-y-5">
            <Scale
              label="Mood"
              value={mood}
              onChange={setMood}
              options={MOODS.map((m) => ({ value: m.value, label: m.label, emoji: m.emoji }))}
            />
            <Scale label="Energy level" value={energy} onChange={setEnergy} options={ENERGY} color="blue" />
            <Scale label="Stress level" value={stress} onChange={setStress} options={STRESS} color="red" />
            <Scale label="Sleep quality" value={sleepQuality} onChange={setSleepQuality} options={SLEEP_QUALITY} color="violet" />

            <div>
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-muted">Sleep duration</label>
                <span className="text-sm font-semibold tabular-nums">{sleepHours}h</span>
              </div>
              <input
                type="range"
                min={0}
                max={14}
                step={0.5}
                value={sleepHours}
                onChange={(e) => setSleepHours(Number(e.target.value))}
                className="slider mt-2"
                style={{ ["--value" as string]: `${(sleepHours / 14) * 100}%` }}
                aria-label="Sleep duration in hours"
              />
              <div className="mt-1 flex justify-between text-[10px] text-muted">
                <span>0h</span>
                <span>7h</span>
                <span>14h</span>
              </div>
            </div>

            <Textarea
              label="Daily reflection"
              value={reflection}
              onChange={(e) => setReflection(e.target.value)}
              placeholder="What went well? What would you change?"
              rows={3}
            />
            <Textarea
              label="Personal notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Anything else you want to remember..."
              rows={2}
            />

            <Button onClick={save} loading={saving} className="w-full sm:w-auto">
              <Save className="h-4 w-4" /> {savedToday ? "Update check-in" : "Save check-in"}
            </Button>
          </div>
        </section>

        <div className="space-y-4 lg:col-span-5">
          <section className="glass-card p-5">
            <h3 className="text-sm font-semibold">Last 7 check-ins</h3>
            <p className="mt-0.5 text-xs text-muted">Averages from your recent entries.</p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <AverageTile label="Mood" value={averages.mood} suffix="/5" />
              <AverageTile label="Energy" value={averages.energy} suffix="/5" />
              <AverageTile label="Stress" value={averages.stress} suffix="/5" />
              <AverageTile label="Sleep" value={averages.sleep} suffix="h" />
            </div>
          </section>

          <section className="glass-card p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">History</h3>
              <span className="text-xs text-muted">{checkIns.length} entries</span>
            </div>
            <div className="mt-3 max-h-[300px] space-y-1 overflow-y-auto pr-1">
              {checkIns.length === 0 && (
                <p className="py-6 text-center text-xs text-muted">Your check-ins will appear here.</p>
              )}
              {checkIns.slice(0, 20).map((c) => (
                <div
                  key={c.id}
                  className="flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-soft/60"
                >
                  <span className="text-lg">{MOODS.find((m) => m.value === c.mood)?.emoji ?? "—"}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium">{formatDate(c.date, { weekday: "short" })}</p>
                    <p className="text-[11px] text-muted">
                      Mood {c.mood ?? "—"} · Energy {c.energy ?? "—"} · Stress {c.stress ?? "—"} · Sleep{" "}
                      {c.sleepHours ?? "—"}h
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <section className="glass-card p-5 lg:col-span-7">
          <h3 className="text-sm font-semibold">Wellness trends</h3>
          <p className="mt-0.5 text-xs text-muted">Mood, energy and stress over your last 30 entries.</p>
          <div className="mt-3">
            {trendData.length > 1 ? (
              <TrendChart
                data={trendData}
                series={[
                  { key: "mood", label: "Mood", color: "#2dd4bf" },
                  { key: "energy", label: "Energy", color: "#60a5fa" },
                  { key: "stress", label: "Stress", color: "#f87171" },
                ]}
              />
            ) : (
              <ChartEmpty text="Record at least two check-ins to see your trend." />
            )}
          </div>
        </section>

        <section className="glass-card p-5 lg:col-span-5">
          <h3 className="text-sm font-semibold">Sleep</h3>
          <p className="mt-0.5 text-xs text-muted">Hours slept per night.</p>
          <div className="mt-4 space-y-2">
            {sleepData.slice(-14).reverse().map((d) => (
              <div key={d.date} className="flex items-center gap-3">
                <span className="w-20 shrink-0 text-[11px] text-muted">{formatDate(d.date)}</span>
                <Progress
                  value={((d.sleepHours ?? 0) / 14) * 100}
                  size="sm"
                  barClassName="bg-blue-500"
                  className="flex-1"
                />
                <span className="w-10 text-right text-[11px] tabular-nums text-ink">{d.sleepHours ?? "—"}h</span>
              </div>
            ))}
            {sleepData.length === 0 && <p className="py-6 text-center text-xs text-muted">No sleep data yet.</p>}
          </div>
        </section>
      </div>
    </div>
  );
}

function Scale({
  label,
  value,
  onChange,
  options,
  color = "teal",
}: {
  label: string;
  value: number | null;
  onChange: (value: number) => void;
  options: { value: number; label: string; emoji?: string }[];
  color?: "teal" | "blue" | "red" | "violet";
}) {
  const active = {
    teal: "border-teal-500/50 bg-teal-500/10 text-accent",
    blue: "border-blue-500/50 bg-blue-500/10 text-accent-blue",
    red: "border-red-500/50 bg-red-500/10 text-red-300",
    violet: "border-violet-500/50 bg-violet-500/10 text-violet-300",
  }[color];

  return (
    <div>
      <div className="flex items-center justify-between">
        <label className="text-xs font-medium text-muted">{label}</label>
        <span className="text-xs font-medium text-ink">{options.find((o) => o.value === value)?.label ?? "Not set"}</span>
      </div>
      <div className="mt-2 grid grid-cols-5 gap-2">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            className={cn(
              "flex flex-col items-center justify-center rounded-xl border px-1 py-2 text-[11px] transition-all hover:border-linestrong focus-ring",
              value === option.value ? active : "border-line bg-soft/50 text-muted"
            )}
            aria-pressed={value === option.value}
          >
            {option.emoji && <span className="text-lg leading-none">{option.emoji}</span>}
            <span className="mt-1 truncate">{option.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function AverageTile({ label, value, suffix }: { label: string; value: number | null; suffix: string }) {
  return (
    <div className="rounded-xl border border-line bg-soft/40 p-3">
      <p className="text-[11px] text-muted">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums">
        {value ?? "—"}
        {value !== null && <span className="text-xs font-normal text-muted">{suffix}</span>}
      </p>
    </div>
  );
}

function ChartEmpty({ text }: { text: string }) {
  return (
    <div className="flex h-[240px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line text-center">
      <HeartPulse className="h-5 w-5 text-muted" />
      <p className="max-w-xs text-xs text-muted">{text}</p>
    </div>
  );
}
