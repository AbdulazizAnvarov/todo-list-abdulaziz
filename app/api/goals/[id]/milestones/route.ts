import { NextRequest } from "next/server";
import { requireUser } from "@/lib/auth";
import { fail, handleError, ok, readJson } from "@/lib/api";
import { addMilestone } from "@/lib/repository";
import { parse, milestoneSchema } from "@/lib/validate";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const body = await readJson(req);
    const { data, error } = parse(milestoneSchema, body);
    if (!data) return fail(error || "Invalid input");
    const milestone = addMilestone(user.id, id, data.title, data.dueDate ?? null);
    if (!milestone) return fail("Goal not found", 404);
    return ok({ milestone }, 201);
  } catch (error) {
    return handleError(error);
  }
}
