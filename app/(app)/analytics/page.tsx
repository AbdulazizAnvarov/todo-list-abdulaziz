import { getSessionUser } from "@/lib/auth";
import { AnalyticsView } from "@/components/analytics/AnalyticsView";

export const dynamic = "force-dynamic";

export default async function AnalyticsPage() {
  await getSessionUser();
  return <AnalyticsView />;
}
