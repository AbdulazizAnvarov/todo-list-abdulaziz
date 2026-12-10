import { NextRequest } from "next/server";
import { requireUser, verifyPassword, hashPassword } from "@/lib/auth";
import { fail, handleError, ok, readJson } from "@/lib/api";
import {
  deleteUserAccount,
  getUserPasswordHash,
  updateUserPassword,
  updateUserName,
  updateTimezone,
} from "@/lib/repository";
import { parse, passwordChangeSchema, profileSchema } from "@/lib/validate";

export const dynamic = "force-dynamic";

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireUser();
    const body = await readJson(req);
    const { data, error } = parse(profileSchema, body);
    if (!data) return fail(error || "Invalid input");
    updateUserName(user.id, data.name);
    updateTimezone(user.id, data.timezone);
    return ok({ user: { ...user, name: data.name, timezone: data.timezone } });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    const body = await readJson(req);
    const { data, error } = parse(passwordChangeSchema, body);
    if (!data) return fail(error || "Invalid input");
    const stored = getUserPasswordHash(user.id);
    if (!stored || !verifyPassword(data.currentPassword, stored)) {
      return fail("Current password is incorrect", 400);
    }
    updateUserPassword(user.id, hashPassword(data.newPassword));
    return ok({ message: "Password updated. Please sign in again on other devices." });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await requireUser();
    const body = await readJson(req);
    const password = typeof body === "object" && body && "password" in body ? String((body as { password: unknown }).password) : "";
    const stored = getUserPasswordHash(user.id);
    if (!stored || !verifyPassword(password, stored)) {
      return fail("Password confirmation is incorrect", 400);
    }
    deleteUserAccount(user.id);
    return ok({ deleted: true });
  } catch (error) {
    return handleError(error);
  }
}
