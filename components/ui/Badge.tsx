import { cn } from "@/lib/client";

type Tone = "teal" | "blue" | "amber" | "red" | "violet" | "slate" | "green";

const tones: Record<Tone, string> = {
  teal: "bg-teal-500/10 text-teal-300 border-teal-500/20",
  blue: "bg-blue-500/10 text-blue-300 border-blue-500/20",
  amber: "bg-amber-500/10 text-accent-amber border-amber-500/20",
  red: "bg-red-500/10 text-red-300 border-red-500/20",
  violet: "bg-violet-500/10 text-violet-300 border-violet-500/20",
  slate: "bg-slate-500/10 text-slate-300 border-slate-500/20",
  green: "bg-emerald-500/10 text-emerald-300 border-emerald-500/20",
};

export function Badge({
  children,
  tone = "slate",
  className,
}: {
  children: React.ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap",
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function priorityTone(priority: string): Tone {
  return { critical: "red", high: "amber", medium: "blue", low: "slate" }[priority] as Tone ?? "slate";
}

export function statusTone(status: string): Tone {
  return {
    completed: "green",
    in_progress: "blue",
    blocked: "red",
    not_started: "slate",
  }[status] as Tone ?? "slate";
}
