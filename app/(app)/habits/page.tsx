import { getSessionUser } from "@/lib/auth";
import { dateKeyInTz } from "@/lib/dates";
import { HabitsView } from "@/components/habits/HabitsView";

export const dynamic = "force-dynamic";

export default async function HabitsPage() {
  const user = await getSessionUser();
  const today = dateKeyInTz(user?.timezone ?? "Asia/Tashkent");
  return <HabitsView today={today} />;
}
