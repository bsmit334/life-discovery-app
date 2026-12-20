import { currentCityId } from "@/lib/city";
import Discover from "@/components/Discover";
import Nav from "@/components/Nav";
import { requirePageUser } from "@/lib/session";
import { getFeed } from "@/lib/services";
import { searchAccounts } from "@/lib/social";
import { CATEGORIES, type Category } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; cat?: string }> }) {
  const u = await requirePageUser();
  const sp = await searchParams;
  const cat = (CATEGORIES as readonly string[]).includes(sp.cat ?? "") ? (sp.cat as Category) : "all";
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <Discover city={await currentCityId()} recs={await getFeed(u.id, await currentCityId())} q={sp.q ?? ""} cat={cat} accounts={sp.q ? await searchAccounts(sp.q, u.id, 12) : []} />
    </main>
  );
}
