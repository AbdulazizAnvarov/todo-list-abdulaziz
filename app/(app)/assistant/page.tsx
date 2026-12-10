import { getSessionUser } from "@/lib/auth";
import { AssistantView } from "@/components/assistant/AssistantView";

export const dynamic = "force-dynamic";

export default async function AssistantPage() {
  await getSessionUser();
  return <AssistantView />;
}
