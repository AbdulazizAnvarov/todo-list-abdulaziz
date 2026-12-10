import { NextRequest } from "next/server";
import { requireUser } from "@/lib/auth";
import { fail, handleError, ok, readJson } from "@/lib/api";
import { deleteHabit, updateHabit } from "@/lib/repository";
import { parse, habitSchema } from "@/lib/validate";

export const dynamic = "force-dynamic";

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const body = await readJson(req);
    const { data, error } = parse(habitSchema.partial(), body);
    if (!data) return fail(error || "Invalid input");
    const habit = updateHabit(user.id, id, {
      name: data.name,
      icon: data.icon,
      color: data.color,
      targetPerWeek: data.targetPerWeek,
      archived: data.archived,
    });
    if (!habit) return fail("Habit not found", 404);
    return ok({ habit });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    if (!deleteHabit(user.id, id)) return fail("Habit not found", 404);
    return ok({ deleted: true });
  } catch (error) {
    return handleError(error);
  }
}
