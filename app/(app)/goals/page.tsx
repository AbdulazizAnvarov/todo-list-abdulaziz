import { getSessionUser } from "@/lib/auth";
import { GoalsView } from "@/components/goals/GoalsView";

export const dynamic = "force-dynamic";

export default async function GoalsPage() {
  await getSessionUser();
  return <GoalsView />;
}
