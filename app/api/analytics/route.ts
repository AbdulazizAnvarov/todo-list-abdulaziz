import { NextRequest } from "next/server";
import { requireUser } from "@/lib/auth";
import { addDays, dateKeyInTz, startOfWeekKey } from "@/lib/dates";
import { clampRange, handleError, ok } from "@/lib/api";
import { computeAnalytics } from "@/lib/analytics";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser();
    const today = dateKeyInTz(user.timezone);
    const params = req.nextUrl.searchParams;
    const preset = params.get("preset") || "30d";
    const category = params.get("category") || null;

    let from = params.get("from") || undefined;
    let to = params.get("to") || today;

    if (!from) {
      const map: Record<string, number> = { "7d": 6, "30d": 29, "90d": 89, "12m": 364 };
      const back = map[preset] ?? 29;
      if (preset === "week") {
        from = startOfWeekKey(today, "monday");
        to = today;
      } else if (preset === "month") {
        from = `${today.slice(0, 7)}-01`;
        to = today;
      } else if (preset === "year") {
        from = `${today.slice(0, 4)}-01-01`;
        to = today;
      } else {
        from = addDays(today, -back);
      }
    }

    const range = clampRange(from, to, 366);
    return ok({
      analytics: computeAnalytics(user.id, range.from, range.to, category, today, user.timezone),
      today,
    });
  } catch (error) {
    return handleError(error);
  }
}
