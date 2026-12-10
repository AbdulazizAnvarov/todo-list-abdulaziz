import { NextRequest } from "next/server";
import { requireUser } from "@/lib/auth";
import { fail, handleError, ok, readJson } from "@/lib/api";
import { getPreferences, updatePreferences } from "@/lib/repository";
import { parse, preferencesSchema } from "@/lib/validate";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireUser();
    return ok({ preferences: getPreferences(user.id) });
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireUser();
    const body = await readJson(req);
    const { data, error } = parse(preferencesSchema, body);
    if (!data) return fail(error || "Invalid input");
    return ok({ preferences: updatePreferences(user.id, data) });
  } catch (error) {
    return handleError(error);
  }
}
