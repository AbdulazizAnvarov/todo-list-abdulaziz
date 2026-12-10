import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getPreferences } from "@/lib/repository";
import { AppShell } from "@/components/shell/AppShell";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/");
  const preferences = getPreferences(user.id);
  return (
    <AppShell user={user} preferences={preferences}>
      {children}
    </AppShell>
  );
}
