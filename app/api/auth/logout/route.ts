import { destroyCurrentSession } from "@/lib/auth";
import { ok } from "@/lib/api";

export async function POST() {
  await destroyCurrentSession();
  return ok({ loggedOut: true });
}
