import { NextRequest } from "next/server";
import { consumePasswordReset, hashPassword } from "@/lib/auth";
import { updateUserPassword } from "@/lib/repository";
import { fail, ok, readJson } from "@/lib/api";
import { z } from "zod";

const schema = z.object({
  token: z.string().min(10, "Invalid reset link"),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
});

export async function POST(req: NextRequest) {
  const body = await readJson(req);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Invalid input");

  const userId = consumePasswordReset(parsed.data.token);
  if (!userId) return fail("This reset link is invalid or has expired", 400);

  updateUserPassword(userId, hashPassword(parsed.data.password));
  return ok({ message: "Password updated. You can now sign in." });
}
