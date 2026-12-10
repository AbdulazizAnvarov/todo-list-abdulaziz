import { NextRequest } from "next/server";
import { requireUser } from "@/lib/auth";
import { fail, handleError, ok, readJson } from "@/lib/api";
import { deleteTask, updateTask } from "@/lib/repository";
import { parse, taskPatchSchema } from "@/lib/validate";

export const dynamic = "force-dynamic";

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const body = await readJson(req);
    const { data, error } = parse(taskPatchSchema, body);
    if (!data) return fail(error || "Invalid input");
    const task = updateTask(user.id, id, data);
    if (!task) return fail("Task not found", 404);
    return ok({ task });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    if (!deleteTask(user.id, id)) return fail("Task not found", 404);
    return ok({ deleted: true });
  } catch (error) {
    return handleError(error);
  }
}
