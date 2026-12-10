"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  CheckSquare,
  HeartPulse,
  Repeat,
  Sparkles,
  Target,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { ThemeToggle } from "@/components/providers/ThemeProvider";
import { apiFetch, cn, errorMessage } from "@/lib/client";
import type { Preferences, User } from "@/lib/types";

type Mode = "signin" | "signup";

interface AuthResponse {
  user: User;
  preferences: Preferences;
}

export function AuthScreen() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotMessage, setForgotMessage] = useState<string | null>(null);
  const [devResetUrl, setDevResetUrl] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
  }, [mode]);

  const applyTheme = (prefs: Preferences) => {
    try {
      localStorage.setItem("pos-theme", prefs.theme);
      document.documentElement.dataset.theme = prefs.theme === "light" ? "light" : "dark";
      document.documentElement.classList.toggle("dark", prefs.theme !== "light");
    } catch {
      /* ignore */
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (mode === "signup" && password !== confirm) {
      setError("Passwords do not match");
      return;
    }
    setLoading(true);
    try {
      const result = await apiFetch<AuthResponse>(`/api/auth/${mode === "signin" ? "login" : "register"}`, {
        method: "POST",
        body: JSON.stringify(
          mode === "signin"
            ? { email, password }
            : { name, email, password, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }
        ),
      });
      applyTheme(result.preferences);
      router.replace("/dashboard");
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const requestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotLoading(true);
    setForgotMessage(null);
    setDevResetUrl(null);
    try {
      const result = await apiFetch<{ message: string; devResetUrl?: string }>("/api/auth/forgot", {
        method: "POST",
        body: JSON.stringify({ email: forgotEmail }),
      });
      setForgotMessage(result.message);
      if (result.devResetUrl) setDevResetUrl(result.devResetUrl);
    } catch (err) {
      setForgotMessage(errorMessage(err));
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-40 top-[-10%] h-[460px] w-[460px] rounded-full bg-teal-500/15 blur-[120px]" />
        <div className="absolute -right-32 top-1/3 h-[420px] w-[420px] rounded-full bg-blue-500/15 blur-[120px]" />
      </div>

      <div className="absolute right-4 top-4 z-10 sm:right-6 sm:top-6">
        <ThemeToggle />
      </div>

      <div className="relative z-0 grid w-full max-w-5xl gap-8 lg:grid-cols-[1.05fr_1fr] lg:items-stretch">
        <div className="hidden flex-col justify-between rounded-3xl border border-line bg-gradient-to-br from-teal-500/[0.08] via-transparent to-blue-500/[0.08] p-8 lg:flex">
          <div>
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl accent-gradient text-white shadow-glow">
                <Sparkles className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-semibold tracking-tight">Productivity OS</p>
                <p className="text-[10px] uppercase tracking-[0.2em] text-muted">Personal workspace</p>
              </div>
            </div>

            <h1 className="mt-14 max-w-md text-4xl font-semibold leading-[1.08] tracking-tight">
              Your life,
              <br />
              <span className="gradient-text">operating system.</span>
            </h1>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted">
              Tasks, habits, goals and wellness in one calm workspace — with an AI coach that reads your real
              progress and helps you plan the day.
            </p>
          </div>

          <div className="space-y-3">
            {[
              { icon: CheckSquare, label: "Advanced tasks", detail: "Priorities, deadlines, time tracking" },
              { icon: Repeat, label: "Habit system", detail: "Monthly grid, streaks, consistency" },
              { icon: Target, label: "Goal tracking", detail: "Milestones and measurable progress" },
              { icon: BarChart3, label: "Real analytics", detail: "Every stat computed from your data" },
              { icon: HeartPulse, label: "Daily wellness", detail: "Mood, energy, sleep and reflection" },
            ].map((item) => (
              <div key={item.label} className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-card text-accent">
                  <item.icon className="h-3.5 w-3.5" />
                </span>
                <div>
                  <p className="text-xs font-medium text-ink">{item.label}</p>
                  <p className="text-[11px] text-muted">{item.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-card w-full p-6 sm:p-8">
          <div className="mb-6 flex items-center gap-2 lg:hidden">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl accent-gradient text-white">
              <Sparkles className="h-4 w-4" />
            </span>
            <span className="text-sm font-semibold">Productivity OS</span>
          </div>

          <div className="mb-6 flex rounded-xl border border-line bg-soft p-1 text-xs font-medium">
            {(["signin", "signup"] as Mode[]).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={cn(
                  "flex-1 rounded-lg py-2 transition-all",
                  mode === m ? "bg-card text-ink shadow-sm" : "text-muted hover:text-ink"
                )}
                aria-pressed={mode === m}
              >
                {m === "signin" ? "Sign in" : "Create account"}
              </button>
            ))}
          </div>

          <div className="mb-6">
            <h2 className="text-xl font-semibold tracking-tight">
              {mode === "signin" ? "Welcome back" : "Start your workspace"}
            </h2>
            <p className="mt-1 text-sm text-muted">
              {mode === "signin" ? "Sign in to continue your progress." : "Free to use. Your data stays yours."}
            </p>
          </div>

          <form onSubmit={submit} className="space-y-4" noValidate>
            <AnimatePresence initial={false}>
              {mode === "signup" && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <Input
                    label="Full name"
                    placeholder="Alex Morgan"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                    required
                  />
                </motion.div>
              )}
            </AnimatePresence>

            <Input
              label="Email"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
            <Input
              label="Password"
              type="password"
              placeholder={mode === "signup" ? "At least 8 characters" : "Your password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              required
            />
            <AnimatePresence initial={false}>
              {mode === "signup" && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <Input
                    label="Confirm password"
                    type="password"
                    placeholder="Repeat your password"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    autoComplete="new-password"
                    required
                  />
                </motion.div>
              )}
            </AnimatePresence>

            {error && (
              <p className="rounded-lg border border-red-500/25 bg-red-500/10 px-3 py-2 text-xs text-red-300" role="alert">
                {error}
              </p>
            )}

            <Button type="submit" size="lg" className="w-full" loading={loading}>
              {loading ? (
                "Signing in..."
              ) : (
                <>
                  {mode === "signin" ? "Sign in" : "Create account"}
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>
          </form>

          <div className="mt-4 flex items-center justify-between text-xs">
            <button
              onClick={() => {
                setForgotOpen(true);
                setForgotMessage(null);
                setDevResetUrl(null);
              }}
              className="font-medium text-accent hover:underline"
            >
              Forgot password?
            </button>
            <span className="text-muted">
              {mode === "signin" ? "New here?" : "Already have an account?"}{" "}
              <button
                onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
                className="font-medium text-ink hover:text-accent"
              >
                {mode === "signin" ? "Create an account" : "Sign in"}
              </button>
            </span>
          </div>

          {process.env.NEXT_PUBLIC_DEMO_HINT === "1" && (
            <div className="mt-6 rounded-xl border border-dashed border-line bg-soft/50 px-4 py-3 text-xs text-muted">
              <p className="font-medium text-ink">Demo workspace</p>
              <p className="mt-0.5">
                Email <span className="text-ink">demo@productivity.os</span> · password{" "}
                <span className="text-ink">demo12345</span>
              </p>
            </div>
          )}
        </div>
      </div>

      <Modal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Reset your password"
        description="Enter your account email and we will generate a reset link."
        size="sm"
      >
        {devResetUrl ? (
          <div className="space-y-3">
            <p className="text-sm text-muted">
              Email delivery is not configured on this server, so here is your temporary reset link:
            </p>
            <a
              href={devResetUrl}
              className="block break-all rounded-xl border border-teal-500/25 bg-teal-500/10 p-3 text-xs text-accent"
            >
              {devResetUrl}
            </a>
            <p className="text-xs text-muted">The link expires in 1 hour and can be used once.</p>
          </div>
        ) : (
          <form onSubmit={requestReset} className="space-y-4">
            <Input
              label="Email"
              type="email"
              placeholder="you@example.com"
              value={forgotEmail}
              onChange={(e) => setForgotEmail(e.target.value)}
              required
            />
            {forgotMessage && <p className="text-xs text-accent">{forgotMessage}</p>}
            <div className="flex gap-2">
              <Button type="submit" loading={forgotLoading} className="flex-1">
                Send reset link
              </Button>
              <Button type="button" variant="ghost" onClick={() => setForgotOpen(false)}>
                Cancel
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
