"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/client";

export function Progress({
  value,
  className,
  barClassName,
  size = "md",
  animated = true,
}: {
  value: number;
  className?: string;
  barClassName?: string;
  size?: "sm" | "md" | "lg";
  animated?: boolean;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div
      className={cn(
        "w-full overflow-hidden rounded-full bg-soft",
        size === "sm" ? "h-1.5" : size === "lg" ? "h-3" : "h-2",
        className
      )}
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      {animated ? (
        <motion.div
          className={cn("h-full rounded-full accent-gradient", barClassName)}
          initial={{ width: 0 }}
          animate={{ width: `${clamped}%` }}
          transition={{ type: "spring", damping: 26, stiffness: 120, duration: 0.8 }}
        />
      ) : (
        <div className={cn("h-full rounded-full accent-gradient", barClassName)} style={{ width: `${clamped}%` }} />
      )}
    </div>
  );
}
