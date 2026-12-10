import { NextRequest } from "next/server";
import { createUserSession, getSessionUser, hashPassword, sessionCookieOptions, verifyPassword } from "@/lib/auth";
import { fail, ok, readJson } from "@/lib/api";
import { findUserByEmail, getUserPasswordHash, getPreferences } from "@/lib/repository";
import { parse, loginSchema } from "@/lib/validate";

export async function POST(req: NextRequest) {
  const body = await readJson(req);
  const { data, error } = parse(loginSchema, body);
  if (!data) return fail(error || "Invalid input");

  const user = findUserByEmail(data.email);
  const stored = user ? getUserPasswordHash(user.id) : null;
  if (!user || !stored || !verifyPassword(data.password, stored)) {
    return fail("Incorrect email or password", 401);
  }

  const session = createUserSession(user.id);
  const res = ok({ user, preferences: getPreferences(user.id) });
  const cookie = sessionCookieOptions(session.expiresAt);
  res.cookies.set(cookie.name, session.token, cookie);
  return res;
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) return fail("Not authenticated", 401);
  return ok({ user, preferences: getPreferences(user.id) });
}
