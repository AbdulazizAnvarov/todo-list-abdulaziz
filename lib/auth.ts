import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { getDb, nowIso, uid } from "@/lib/db";
import type { User } from "@/lib/types";

export const SESSION_COOKIE = "pos_session";
const SESSION_DAYS = 30;

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const candidate = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  if (candidate.length !== expected.length) return false;
  return timingSafeEqual(candidate, expected);
}

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function createUserSession(userId: string): { token: string; expiresAt: string } {
  const db = getDb();
  const token = randomBytes(32).toString("hex");
  const tokenHash = sha256(token);
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400000).toISOString();
  db.prepare(
    "INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)"
  ).run(uid(), userId, tokenHash, expiresAt, nowIso());
  db.prepare("DELETE FROM sessions WHERE expires_at < ?").run(nowIso());
  return { token, expiresAt };
}

export function sessionCookieOptions(expiresAt: string) {
  return {
    name: SESSION_COOKIE,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(expiresAt),
  };
}

export async function getSessionUser(): Promise<User | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return getUserByToken(token);
}

export function getUserByToken(token: string): User | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT u.id, u.email, u.name, u.timezone, u.avatar_color, u.created_at
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`
    )
    .get(sha256(token), nowIso());
  return mapUser(row);
}

export async function destroyCurrentSession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    getDb().prepare("DELETE FROM sessions WHERE token_hash = ?").run(sha256(token));
  }
  cookieStore.set({ name: SESSION_COOKIE, value: "", path: "/", maxAge: 0 });
}

export function mapUser(row: unknown): User | null {
  if (!row) return null;
  const r = row as Record<string, unknown>;
  return {
    id: String(r.id),
    email: String(r.email),
    name: String(r.name),
    timezone: String(r.timezone || "Asia/Tashkent"),
    avatarColor: String(r.avatar_color || "#2dd4bf"),
    createdAt: String(r.created_at),
  };
}

export class AuthError extends Error {
  status = 401;
}

export async function requireUser(): Promise<User> {
  const user = await getSessionUser();
  if (!user) {
    throw new AuthError("Authentication required");
  }
  return user;
}

export function createPasswordReset(userId: string): string {
  const db = getDb();
  const token = randomBytes(24).toString("hex");
  const expiresAt = new Date(Date.now() + 3600_000).toISOString();
  db.prepare(
    "INSERT INTO password_resets (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)"
  ).run(uid(), userId, sha256(token), expiresAt, nowIso());
  return token;
}

export function consumePasswordReset(token: string): string | null {
  const db = getDb();
  const row = db
    .prepare(
      "SELECT id, user_id FROM password_resets WHERE token_hash = ? AND expires_at > ? AND used_at IS NULL"
    )
    .get(sha256(token), nowIso()) as { id: string; user_id: string } | undefined;
  if (!row) return null;
  db.prepare("UPDATE password_resets SET used_at = ? WHERE id = ?").run(nowIso(), row.id);
  return row.user_id;
}

export function defaultHabits() {
  return [
    { name: "Wake Up Early", icon: "⏰", color: "#f59e0b", target: 7 },
    { name: "Morning Routine", icon: "☀️", color: "#f97316", target: 7 },
    { name: "Exercise / Gym", icon: "💪", color: "#ef4444", target: 5 },
    { name: "Study Cybersecurity", icon: "🛡️", color: "#14b8a6", target: 5 },
    { name: "Practice English", icon: "🗣️", color: "#3b82f6", target: 6 },
    { name: "University Studies", icon: "🎓", color: "#8b5cf6", target: 5 },
    { name: "Work on Personal Projects", icon: "🚀", color: "#06b6d4", target: 5 },
    { name: "Read Books", icon: "📚", color: "#ec4899", target: 5 },
    { name: "Healthy Nutrition", icon: "🥗", color: "#84cc16", target: 7 },
    { name: "Sleep on Time", icon: "🌙", color: "#6366f1", target: 7 },
  ];
}
