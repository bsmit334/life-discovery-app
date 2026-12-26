import { redirect } from "next/navigation";
import { AccountLink } from "@/components/AccountSwitcher";
import QuickStart from "@/components/QuickStart";
import { requirePageUser } from "@/lib/session";
import { getPreferences } from "@/lib/services";
import { currentCityId } from "@/lib/city";
import { listPhotos } from "@/lib/boardPhotos";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const u = await requirePageUser({ allowUnonboarded: true });
  const { next } = await searchParams;
  // Where they were headed when they signed up (only pages on this site).
  const back = typeof next === "string" && /^\/(?![/\\])/.test(next) ? next : null;
  const prefs = await getPreferences(u.id);
  if (prefs.onboarded) redirect(back ?? "/board");
  // Photos from an earlier visit are still there if they left halfway.
  const album = await listPhotos(u.id, null);
  return (
    <>
      <QuickStart photosOn={album.available} photos={album.photos} name={u.name} initial={{ interests: prefs.interests, budget: prefs.budget, ageRange: prefs.ageRange }} city={await currentCityId()} next={back} />
      <AccountLink username={u.username} />
    </>
  );
}
