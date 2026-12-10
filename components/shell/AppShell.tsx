"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  CheckSquare,
  ChevronsLeft,
  ChevronsRight,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Menu,
  Repeat,
  Settings,
  Sparkles,
  Target,
  X,
} from "lucide-react";
import { cn } from "@/lib/client";
import { ThemeToggle } from "@/components/providers/ThemeProvider";
import type { Preferences, User } from "@/lib/types";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/tasks", label: "Tasks", icon: CheckSquare },
  { href: "/habits", label: "Habits", icon: Repeat },
  { href: "/goals", label: "Goals", icon: Target },
  { href: "/wellness", label: "Wellness", icon: HeartPulse },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/assistant", label: "AI Assistant", icon: Sparkles, accent: true },
  { href: "/settings", label: "Settings", icon: Settings },
];

const TITLES: Record<string, { title: string; subtitle: string }> = {
  "/dashboard": { title: "Dashboard", subtitle: "Your day at a glance" },
  "/tasks": { title: "Tasks", subtitle: "Plan, prioritize and execute" },
  "/habits": { title: "Habits", subtitle: "Build consistency, one day at a time" },
  "/goals": { title: "Goals", subtitle: "Turn ambition into measurable progress" },
  "/wellness": { title: "Wellness", subtitle: "Check in with yourself" },
  "/analytics": { title: "Analytics", subtitle: "Understand how you actually work" },
  "/assistant": { title: "AI Assistant", subtitle: "Your productivity coach" },
  "/settings": { title: "Settings", subtitle: "Account, preferences and data" },
};

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

export function AppShell({
  user,
  preferences,
  children,
}: {
  user: User;
  preferences: Preferences;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stored = localStorage.getItem("pos-sidebar-collapsed");
    if (stored === "1") setCollapsed(true);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      localStorage.setItem("pos-sidebar-collapsed", prev ? "0" : "1");
      return !prev;
    });
  };

  const signOut = async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    router.replace("/");
    router.refresh();
  };

  const meta = TITLES[pathname] ?? { title: "Dashboard", subtitle: "Your day at a glance" };

  return (
    <div className="min-h-screen">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-line bg-elevated/70 backdrop-blur-xl transition-[width] duration-300 lg:flex",
          collapsed ? "w-[78px]" : "w-[264px]"
        )}
      >
        <SidebarBrand collapsed={collapsed} />
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4 no-scrollbar">
          {NAV.map((item) => {
            const active = pathname === item.href || pathname.startsWith(item.href + "/");
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                className={cn(
                  "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200",
                  active
                    ? "bg-teal-500/10 text-accent ring-1 ring-inset ring-teal-500/20"
                    : "text-muted hover:bg-soft hover:text-ink",
                  collapsed && "justify-center px-2"
                )}
              >
                <Icon className={cn("h-[18px] w-[18px] shrink-0", active && "text-accent")} />
                {!collapsed && <span className="truncate">{item.label}</span>}
                {!collapsed && item.accent && (
                  <span className="ml-auto rounded-md bg-blue-500/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-accent-blue">
                    AI
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-line p-3">
          {!collapsed ? (
            <div className="flex items-center gap-3 rounded-xl bg-soft/60 px-3 py-2.5">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-slate-900"
                style={{ backgroundColor: user.avatarColor }}
              >
                {initials(user.name)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-ink">{user.name}</p>
                <p className="truncate text-[11px] text-muted">{user.email}</p>
              </div>
              <button
                onClick={signOut}
                className="rounded-lg p-1.5 text-muted transition-colors hover:bg-card hover:text-red-400 focus-ring"
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <div
                className="flex h-9 w-9 items-center justify-center rounded-full text-xs font-semibold text-slate-900"
                style={{ backgroundColor: user.avatarColor }}
                title={user.name}
              >
                {initials(user.name)}
              </div>
              <button
                onClick={signOut}
                className="rounded-lg p-1.5 text-muted transition-colors hover:text-red-400 focus-ring"
                aria-label="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
        <button
          onClick={toggleCollapsed}
          className="absolute -right-3 top-8 hidden h-6 w-6 items-center justify-center rounded-full border border-line bg-elevated text-muted shadow-sm transition-colors hover:text-ink lg:flex"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <ChevronsRight className="h-3 w-3" /> : <ChevronsLeft className="h-3 w-3" />}
        </button>
      </aside>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.button
              aria-label="Close menu"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: -300 }}
              animate={{ x: 0 }}
              exit={{ x: -300 }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
              className="absolute inset-y-0 left-0 flex w-[280px] flex-col border-r border-line bg-elevated"
            >
              <div className="flex items-center justify-between border-b border-line px-4 py-4">
                <SidebarBrand collapsed={false} />
                <button
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg p-1.5 text-muted hover:bg-soft hover:text-ink focus-ring"
                  aria-label="Close menu"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
                {NAV.map((item) => {
                  const active = pathname === item.href;
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                        active
                          ? "bg-teal-500/10 text-accent ring-1 ring-inset ring-teal-500/20"
                          : "text-muted hover:bg-soft hover:text-ink"
                      )}
                    >
                      <Icon className="h-[18px] w-[18px]" />
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
              <div className="border-t border-line p-3">
                <div className="flex items-center gap-3 rounded-xl bg-soft/60 px-3 py-2.5">
                  <div
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-slate-900"
                    style={{ backgroundColor: user.avatarColor }}
                  >
                    {initials(user.name)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold">{user.name}</p>
                    <p className="truncate text-[11px] text-muted">{user.email}</p>
                  </div>
                  <button
                    onClick={signOut}
                    className="rounded-lg p-1.5 text-muted hover:text-red-400"
                    aria-label="Sign out"
                  >
                    <LogOut className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main column */}
      <div className={cn("transition-[padding] duration-300", collapsed ? "lg:pl-[78px]" : "lg:pl-[264px]")}>
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-app/75 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
          <button
            onClick={() => setMobileOpen(true)}
            className="rounded-lg p-2 text-muted hover:bg-soft hover:text-ink focus-ring lg:hidden"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-semibold tracking-tight sm:text-lg">{meta.title}</h1>
            <p className="hidden truncate text-xs text-muted sm:block">{meta.subtitle}</p>
          </div>
          <Link
            href="/assistant"
            className="hidden items-center gap-2 rounded-xl border border-teal-500/25 bg-teal-500/10 px-3 py-2 text-xs font-medium text-accent transition-all hover:bg-teal-500/15 sm:flex"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Ask AI
          </Link>
          <ThemeToggle />
          <div className="relative" ref={menuRef}>
            <button
              onClick={() => setMenuOpen((v) => !v)}
              className="flex items-center gap-2 rounded-xl border border-line bg-card py-1.5 pl-1.5 pr-2 transition-colors hover:border-linestrong focus-ring"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
            >
              <span
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[11px] font-semibold text-slate-900"
                style={{ backgroundColor: user.avatarColor }}
              >
                {initials(user.name)}
              </span>
              <span className="hidden max-w-[120px] truncate text-xs font-medium sm:block">{user.name}</span>
            </button>
            <AnimatePresence>
              {menuOpen && (
                <motion.div
                  role="menu"
                  initial={{ opacity: 0, y: 6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.98 }}
                  transition={{ duration: 0.15 }}
                  className="absolute right-0 mt-2 w-56 overflow-hidden rounded-xl border border-line bg-elevated p-1.5 shadow-pop"
                >
                  <div className="border-b border-line px-3 pb-2.5 pt-2">
                    <p className="truncate text-sm font-semibold">{user.name}</p>
                    <p className="truncate text-xs text-muted">{user.email}</p>
                  </div>
                  <Link
                    href="/settings"
                    className="mt-1.5 flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted transition-colors hover:bg-soft hover:text-ink"
                    role="menuitem"
                  >
                    <Settings className="h-4 w-4" /> Settings
                  </Link>
                  <button
                    onClick={signOut}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted transition-colors hover:bg-soft hover:text-red-400"
                    role="menuitem"
                  >
                    <LogOut className="h-4 w-4" /> Sign out
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </header>

        <motion.main
          key={pathname}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
        >
          {children}
        </motion.main>
      </div>
    </div>
  );
}

function SidebarBrand({ collapsed }: { collapsed: boolean }) {
  return (
    <Link href="/dashboard" className="flex items-center gap-3 px-4 py-5">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl accent-gradient text-white shadow-glow">
        <Sparkles className="h-[18px] w-[18px]" />
      </span>
      {!collapsed && (
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold tracking-tight">Productivity OS</span>
          <span className="block truncate text-[10px] uppercase tracking-[0.18em] text-muted">Personal workspace</span>
        </span>
      )}
    </Link>
  );
}
