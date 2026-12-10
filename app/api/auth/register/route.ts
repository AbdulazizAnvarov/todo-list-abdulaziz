import { NextRequest } from "next/server";
import {
  createUserSession,
  hashPassword,
  requireUser,
  sessionCookieOptions,
} from "@/lib/auth";
import { fail, ok, readJson } from "@/lib/api";
import { createUser, findUserByEmail, getPreferences } from "@/lib/repository";
import { parse, registerSchema } from "@/lib/validate";

export async function POST(req: NextRequest) {
  const body = await readJson(req);
  const { data, error } = parse(registerSchema, body);
  if (!data) return fail(error || "Invalid input");

  const existing = findUserByEmail(data.email);
  if (existing) return fail("An account with this email already exists", 409);

  const user = createUser(data.email, data.name, hashPassword(data.password), data.timezone);
  const session = createUserSession(user.id);
  const res = ok({ user, preferences: getPreferences(user.id) }, 201);
  const cookie = sessionCookieOptions(session.expiresAt);
  res.cookies.set(cookie.name, session.token, cookie);
  return res;
}

export async function GET() {
  const user = await requireUser();
  return ok({ user, preferences: getPreferences(user.id) });
}
