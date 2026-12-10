import { NextRequest } from "next/server";
import { requireUser } from "@/lib/auth";
import { fail, handleError, ok, readJson } from "@/lib/api";
import { listHabitCompletions, setHabitCompletion } from "@/lib/repository";
import { parse, completionSchema } from "@/lib/validate";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser();
    const from = req.nextUrl.searchParams.get("from") || undefined;
    const to = req.nextUrl.searchParams.get("to") || undefined;
    return ok({ completions: listHabitCompletions(user.id, from, to) });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    const body = await readJson(req);
    const { data, error } = parse(completionSchema, body);
    if (!data) return fail(error || "Invalid input");
    const saved = setHabitCompletion(user.id, data.habitId, data.date, data.completed);
    if (!saved) return fail("Habit not found", 404);
    return ok({ saved: true });
  } catch (error) {
    return handleError(error);
  }
}
