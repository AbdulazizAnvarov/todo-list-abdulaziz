import { NextRequest } from "next/server";
import { requireUser } from "@/lib/auth";
import { fail, handleError, ok, readJson } from "@/lib/api";
import { createHabit, listHabits } from "@/lib/repository";
import { parse, habitSchema } from "@/lib/validate";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireUser();
    return ok({ habits: listHabits(user.id, true) });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    const body = await readJson(req);
    const { data, error } = parse(habitSchema, body);
    if (!data) return fail(error || "Invalid input");
    const habit = createHabit(user.id, {
      name: data.name,
      icon: data.icon,
      color: data.color,
      targetPerWeek: data.targetPerWeek,
      archived: data.archived ?? false,
    });
    return ok({ habit }, 201);
  } catch (error) {
    return handleError(error);
  }
}
