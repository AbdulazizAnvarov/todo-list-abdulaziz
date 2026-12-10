import { NextRequest } from "next/server";
import { requireUser } from "@/lib/auth";
import { fail, handleError, ok, readJson } from "@/lib/api";
import { createGoal, listGoals } from "@/lib/repository";
import { parse, goalSchema } from "@/lib/validate";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireUser();
    return ok({ goals: listGoals(user.id, true) });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    const body = await readJson(req);
    const { data, error } = parse(goalSchema, body);
    if (!data) return fail(error || "Invalid input");
    const goal = createGoal(user.id, {
      title: data.title,
      description: data.description,
      category: data.category,
      period: data.period,
      startDate: data.startDate,
      targetDate: data.targetDate ?? null,
      priority: data.priority,
      currentValue: data.currentValue ?? 0,
      targetValue: data.targetValue ?? 100,
      status: data.status ?? "active",
    });
    return ok({ goal }, 201);
  } catch (error) {
    return handleError(error);
  }
}
