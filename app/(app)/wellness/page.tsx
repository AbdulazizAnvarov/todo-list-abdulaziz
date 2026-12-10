import { getSessionUser } from "@/lib/auth";
import { dateKeyInTz } from "@/lib/dates";
import { WellnessView } from "@/components/wellness/WellnessView";

export const dynamic = "force-dynamic";

export default async function WellnessPage() {
  const user = await getSessionUser();
  return <WellnessView today={dateKeyInTz(user?.timezone ?? "Asia/Tashkent")} />;
}
