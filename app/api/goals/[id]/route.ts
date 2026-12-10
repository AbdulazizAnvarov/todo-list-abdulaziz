import { NextRequest } from "next/server";
import { requireUser } from "@/lib/auth";
import { fail, handleError, ok, readJson } from "@/lib/api";
import { updateGoal } from "@/lib/repository";
import { parse, goalSchema } from "@/lib/validate";

export const dynamic = "force-dynamic";

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const body = await readJson(req);
    const { data, error } = parse(goalSchema.partial(), body);
    if (!data) return fail(error || "Invalid input");
    const goal = updateGoal(user.id, id, data);
    if (!goal) return fail("Goal not found", 404);
    return ok({ goal });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const { deleteGoal } = await import("@/lib/repository");
    if (!deleteGoal(user.id, id)) return fail("Goal not found", 404);
    return ok({ deleted: true });
  } catch (error) {
    return handleError(error);
  }
}
