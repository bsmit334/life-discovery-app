import { redirect } from "next/navigation";
import { requirePageUser } from "@/lib/session";
import { ensureUsername } from "@/lib/social";

export const dynamic = "force-dynamic";

/** "My profile" lives at /u/<username>. */
export default async function Page() {
  const u = await requirePageUser();
  redirect(`/u/${await ensureUsername(u.id)}`);
}
