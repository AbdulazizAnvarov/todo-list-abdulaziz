import { requireUser } from "@/lib/auth";
import { dateKeyInTz } from "@/lib/dates";
import { handleError, ok } from "@/lib/api";
import { computeDashboard } from "@/lib/analytics";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireUser();
    const today = dateKeyInTz(user.timezone);
    return ok({ dashboard: computeDashboard(user.id, today, user.timezone), today });
  } catch (error) {
    return handleError(error);
  }
}
