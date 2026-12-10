import { NextRequest } from "next/server";
import { requireUser } from "@/lib/auth";
import { fail, handleError, ok, readJson } from "@/lib/api";
import { deleteMilestone, toggleMilestone } from "@/lib/repository";
import { z } from "zod";

export const dynamic = "force-dynamic";

const schema = z.object({ completed: z.boolean() });

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const body = await readJson(req);
    const parsed = schema.safeParse(body);
    if (!parsed.success) return fail("Invalid input");
    if (!toggleMilestone(user.id, id, parsed.data.completed)) return fail("Milestone not found", 404);
    return ok({ saved: true });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    if (!deleteMilestone(user.id, id)) return fail("Milestone not found", 404);
    return ok({ deleted: true });
  } catch (error) {
    return handleError(error);
  }
}
