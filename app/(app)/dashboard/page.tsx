import { getSessionUser } from "@/lib/auth";
import { DashboardView } from "@/components/dashboard/DashboardView";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await getSessionUser();
  return <DashboardView userName={user?.name ?? "there"} />;
}
