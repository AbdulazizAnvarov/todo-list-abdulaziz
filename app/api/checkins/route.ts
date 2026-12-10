import { NextRequest } from "next/server";
import { requireUser } from "@/lib/auth";
import { fail, handleError, ok, readJson } from "@/lib/api";
import { listCheckIns, upsertCheckIn } from "@/lib/repository";
import { parse, checkinSchema } from "@/lib/validate";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser();
    const from = req.nextUrl.searchParams.get("from") || undefined;
    const to = req.nextUrl.searchParams.get("to") || undefined;
    return ok({ checkIns: listCheckIns(user.id, from, to) });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    const body = await readJson(req);
    const { data, error } = parse(checkinSchema, body);
    if (!data) return fail(error || "Invalid input");
    const checkIn = upsertCheckIn(user.id, {
      date: data.date,
      mood: data.mood ?? null,
      energy: data.energy ?? null,
      stress: data.stress ?? null,
      sleepHours: data.sleepHours ?? null,
      sleepQuality: data.sleepQuality ?? null,
      reflection: data.reflection ?? "",
      notes: data.notes ?? "",
    });
    return ok({ checkIn }, 201);
  } catch (error) {
    return handleError(error);
  }
}
