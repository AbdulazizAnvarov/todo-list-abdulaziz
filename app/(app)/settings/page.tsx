import { getSessionUser } from "@/lib/auth";
import { getPreferences } from "@/lib/repository";
import { SettingsView } from "@/components/settings/SettingsView";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await getSessionUser();
  const preferences = getPreferences(user!.id);
  return <SettingsView initialUser={user!} initialPreferences={preferences} />;
}
