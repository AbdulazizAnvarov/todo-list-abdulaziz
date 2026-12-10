"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Download,
  KeyRound,
  LogOut,
  Monitor,
  Moon,
  Palette,
  Save,
  Settings2,
  Shield,
  Sparkles,
  Sun,
  Trash2,
  UserRound,
} from "lucide-react";
import { apiFetch, cn, downloadUrl } from "@/lib/client";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { useTheme } from "@/components/providers/ThemeProvider";
import { formatDate } from "@/lib/dates";
import type { Preferences, User } from "@/lib/types";

interface MeResponse {
  user: User;
  preferences: Preferences;
}

const TIMEZONES = [
  "Asia/Tashkent",
  "Asia/Almaty",
  "Asia/Dubai",
  "Asia/Karachi",
  "Asia/Kolkata",
  "Asia/Shanghai",
  "Asia/Tokyo",
  "Europe/London",
  "Europe/Berlin",
  "Europe/Moscow",
  "America/New_York",
  "America/Los_Angeles",
  "UTC",
];

export function SettingsView({ initialUser, initialPreferences }: { initialUser: User; initialPreferences: Preferences }) {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const toast = useToast();
  const [name, setName] = useState(initialUser.name);
  const [timezone, setTimezone] = useState(initialUser.timezone);
  const [preferences, setPreferences] = useState(initialPreferences);
  const [savingProfile, setSavingProfile] = useState(false);
  const [notifications, setNotifications] = useState(initialPreferences.notifications);
  const [model, setModel] = useState(initialPreferences.geminiModel);
  const [savingModel, setSavingModel] = useState(false);
  const [aiStatus, setAiStatus] = useState<{ configured: boolean; model: string } | null>(null);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    apiFetch<{ configured: boolean; model: string }>("/api/ai/status")
      .then(setAiStatus)
      .catch(() => setAiStatus({ configured: false, model: "gemini-2.5-flash" }));
  }, []);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await apiFetch("/api/profile", { method: "PATCH", body: JSON.stringify({ name, timezone }) });
      toast("Profile updated");
      router.refresh();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not update profile", "error");
    } finally {
      setSavingProfile(false);
    }
  };

  const savePreferences = async (patch: Partial<Preferences>) => {
    const next = { ...preferences, ...patch };
    setPreferences(next);
    try {
      await apiFetch("/api/preferences", { method: "PATCH", body: JSON.stringify(patch) });
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not save preferences", "error");
    }
  };

  const chooseTheme = (next: "dark" | "light" | "system") => {
    setTheme(next);
    savePreferences({ theme: next });
  };

  const toggleNotifications = (value: boolean) => {
    setNotifications(value);
    savePreferences({ notifications: value });
  };

  const saveModel = async () => {
    setSavingModel(true);
    try {
      await apiFetch("/api/ai/status", { method: "PATCH", body: JSON.stringify({ model }) });
      setPreferences((p) => ({ ...p, geminiModel: model }));
      toast("AI model updated");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not update model", "error");
    } finally {
      setSavingModel(false);
    }
  };

  const testConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const result = await apiFetch<{ connected: boolean; message: string }>("/api/ai/test", { method: "POST" });
      setTestResult({ ok: result.connected, message: result.message });
    } catch (err) {
      setTestResult({ ok: false, message: err instanceof Error ? err.message : "Connection test failed" });
    } finally {
      setTesting(false);
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast("New passwords do not match", "error");
      return;
    }
    setChangingPassword(true);
    try {
      await apiFetch("/api/profile", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      toast("Password updated");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not change password", "error");
    } finally {
      setChangingPassword(false);
    }
  };

  const deleteAccount = async () => {
    setDeleting(true);
    try {
      await apiFetch("/api/profile", { method: "DELETE", body: JSON.stringify({ password: deletePassword }) });
      await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
      toast("Account deleted");
      router.replace("/");
      router.refresh();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not delete account", "error");
    } finally {
      setDeleting(false);
    }
  };

  const signOut = async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    router.replace("/");
    router.refresh();
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="space-y-5 lg:col-span-7">
        <section className="glass-card p-5">
          <SectionTitle icon={<UserRound className="h-4 w-4" />} title="Profile" description="How you appear across the workspace." />
          <form onSubmit={saveProfile} className="mt-5 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Full name" value={name} onChange={(e) => setName(e.target.value)} required />
              <Input label="Email" value={initialUser.email} disabled hint="Email changes are not supported in this version." />
            </div>
            <Select label="Timezone" value={timezone} onChange={(e) => setTimezone(e.target.value)}>
              {TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz.replace("_", " ")}
                </option>
              ))}
              {!TIMEZONES.includes(timezone) && <option value={timezone}>{timezone}</option>}
            </Select>
            <div className="flex items-center justify-between">
              <p className="text-[11px] text-muted">Member since {formatDate(initialUser.createdAt.slice(0, 10), { year: "numeric" })}</p>
              <Button type="submit" loading={savingProfile}>
                <Save className="h-4 w-4" /> Save profile
              </Button>
            </div>
          </form>
        </section>

        <section className="glass-card p-5">
          <SectionTitle icon={<Palette className="h-4 w-4" />} title="Appearance" description="Choose a theme for the interface." />
          <div className="mt-5 grid grid-cols-3 gap-3">
            {[
              { key: "dark" as const, label: "Dark", icon: <Moon className="h-4 w-4" /> },
              { key: "light" as const, label: "Light", icon: <Sun className="h-4 w-4" /> },
              { key: "system" as const, label: "System", icon: <Monitor className="h-4 w-4" /> },
            ].map((option) => (
              <button
                key={option.key}
                onClick={() => chooseTheme(option.key)}
                className={cn(
                  "flex flex-col items-center gap-2 rounded-xl border p-4 text-xs font-medium transition-all",
                  theme === option.key
                    ? "border-teal-500/50 bg-teal-500/10 text-accent"
                    : "border-line bg-soft/30 text-muted hover:border-linestrong hover:text-ink"
                )}
                aria-pressed={theme === option.key}
              >
                {option.icon}
                {option.label}
                {theme === option.key && <Check className="h-3 w-3" />}
              </button>
            ))}
          </div>
        </section>

        <section className="glass-card p-5">
          <SectionTitle icon={<Settings2 className="h-4 w-4" />} title="Notifications" description="Control in-app reminders and digests." />
          <div className="mt-4 space-y-3">
            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-line px-4 py-3">
              <div>
                <p className="text-sm font-medium">Task reminders</p>
                <p className="text-[11px] text-muted">Remind me about tasks due today when I open the dashboard.</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={notifications}
                onClick={() => toggleNotifications(!notifications)}
                className={cn(
                  "relative h-6 w-11 shrink-0 rounded-full transition-colors",
                  notifications ? "accent-gradient" : "bg-line"
                )}
              >
                <span
                  className={cn(
                    "absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all",
                    notifications ? "left-[22px]" : "left-0.5"
                  )}
                />
              </button>
            </label>
          </div>
        </section>

        <section className="glass-card p-5">
          <SectionTitle icon={<Download className="h-4 w-4" />} title="Data export" description="Download everything you have stored." />
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <button
              onClick={() => downloadUrl("/api/export?format=json")}
              className="flex items-center gap-3 rounded-xl border border-line px-4 py-3 text-left transition-colors hover:border-linestrong hover:bg-soft/50"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-500/10 text-accent">
                <Download className="h-4 w-4" />
              </span>
              <span>
                <span className="block text-sm font-medium">JSON archive</span>
                <span className="block text-[11px] text-muted">All records in one file</span>
              </span>
            </button>
            <button
              onClick={() => downloadUrl("/api/export?format=csv")}
              className="flex items-center gap-3 rounded-xl border border-line px-4 py-3 text-left transition-colors hover:border-linestrong hover:bg-soft/50"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-500/10 text-accent-blue">
                <Download className="h-4 w-4" />
              </span>
              <span>
                <span className="block text-sm font-medium">CSV workbook</span>
                <span className="block text-[11px] text-muted">Separate file per table</span>
              </span>
            </button>
          </div>
        </section>
      </div>

      <div className="space-y-5 lg:col-span-5">
        <section className="glass-card p-5">
          <SectionTitle icon={<Sparkles className="h-4 w-4" />} title="Gemini AI" description="Server-side connection to Google Gemini." />
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-line bg-soft/40 px-3 py-2.5 text-xs">
            {aiStatus?.configured ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-accent" />
                <span className="text-ink">API key configured</span>
              </>
            ) : (
              <>
                <AlertTriangle className="h-4 w-4 text-accent-amber" />
                <span className="text-muted">GEMINI_API_KEY missing</span>
              </>
            )}
          </div>
          <div className="mt-3 flex gap-2">
            <Input
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="gemini-2.5-flash"
              aria-label="Gemini model"
            />
            <Button variant="secondary" onClick={saveModel} loading={savingModel}>
              Save
            </Button>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-muted">
            The key is read from the server environment and never sent to the browser. Add{" "}
            <code className="rounded bg-black/10 px-1 dark:bg-white/10">GEMINI_API_KEY</code> to <code className="rounded bg-black/10 px-1 dark:bg-white/10">.env.local</code>.
          </p>
          <Button variant="outline" className="mt-3 w-full" onClick={testConnection} loading={testing}>
            Test connection
          </Button>
          {testResult && (
            <p className={cn("mt-2 rounded-lg px-3 py-2 text-xs", testResult.ok ? "bg-teal-500/10 text-accent" : "bg-red-500/10 text-red-300")}>
              {testResult.message}
            </p>
          )}
        </section>

        <section className="glass-card p-5">
          <SectionTitle icon={<Shield className="h-4 w-4" />} title="Account security" description="Keep your workspace protected." />
          <form onSubmit={changePassword} className="mt-4 space-y-3">
            <Input
              label="Current password"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
              autoComplete="current-password"
            />
            <Input
              label="New password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              autoComplete="new-password"
            />
            <Input
              label="Confirm new password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              autoComplete="new-password"
            />
            <Button type="submit" variant="secondary" loading={changingPassword} className="w-full">
              <KeyRound className="h-4 w-4" /> Update password
            </Button>
          </form>
          <div className="mt-4 space-y-2 border-t border-line pt-4">
            <Button variant="outline" className="w-full justify-between" onClick={signOut}>
              <span className="flex items-center gap-2">
                <LogOut className="h-4 w-4" /> Sign out
              </span>
            </Button>
            <Button variant="danger" className="w-full justify-between" onClick={() => setDeleteOpen(true)}>
              <span className="flex items-center gap-2">
                <Trash2 className="h-4 w-4" /> Delete account
              </span>
            </Button>
            <p className="text-[11px] leading-relaxed text-muted">
              Deleting your account permanently removes every task, habit, goal and check-in.
            </p>
          </div>
        </section>
      </div>

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete account"
        description="This cannot be undone."
        size="sm"
      >
        <p className="text-sm text-muted">
          All of your data will be permanently deleted. Enter your password to confirm.
        </p>
        <Input
          type="password"
          value={deletePassword}
          onChange={(e) => setDeletePassword(e.target.value)}
          placeholder="Password"
          className="mt-4"
          autoComplete="current-password"
        />
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setDeleteOpen(false)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={deleteAccount} loading={deleting}>
            Delete my account
          </Button>
        </div>
      </Modal>
    </div>
  );
}

function SectionTitle({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-500/10 text-accent">
        {icon}
      </span>
      <div>
        <h3 className="text-sm font-semibold">{title}</h3>
        <p className="mt-0.5 text-xs text-muted">{description}</p>
      </div>
    </div>
  );
}
