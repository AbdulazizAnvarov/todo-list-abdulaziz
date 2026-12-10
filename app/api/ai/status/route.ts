import { NextRequest } from "next/server";
import { requireUser } from "@/lib/auth";
import { fail, handleError, ok, readJson } from "@/lib/api";
import { updatePreferences } from "@/lib/repository";
import { z } from "zod";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireUser();
    const { getPreferences } = await import("@/lib/repository");
    const key = process.env.GEMINI_API_KEY;
    return ok({
      configured: Boolean(key),
      model: getPreferences(user.id).geminiModel || process.env.GEMINI_MODEL || "gemini-2.5-flash",
      keySource: key ? "environment" : null,
    });
  } catch (error) {
    return handleError(error);
  }
}

const schema = z.object({ model: z.string().trim().min(1).max(80) });

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireUser();
    const body = await readJson(req);
    const parsed = schema.safeParse(body);
    if (!parsed.success) return fail("Invalid model name");
    const preferences = updatePreferences(user.id, { geminiModel: parsed.data.model });
    return ok({ preferences });
  } catch (error) {
    return handleError(error);
  }
}
