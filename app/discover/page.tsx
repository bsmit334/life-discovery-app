import { currentCityId } from "@/lib/city";
import Discover from "@/components/Discover";
import Nav from "@/components/Nav";
import { pageViewer } from "@/lib/session";
import { getFeed } from "@/lib/services";
import { searchAccounts } from "@/lib/social";
import { CATEGORIES, type Category } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; cat?: string }> }) {
  const { user: u, id: viewer } = await pageViewer();
  const sp = await searchParams;
  const cat = (CATEGORIES as readonly string[]).includes(sp.cat ?? "") ? (sp.cat as Category) : "all";
  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <Discover city={await currentCityId()} recs={await getFeed(viewer, await currentCityId())} q={sp.q ?? ""} cat={cat} accounts={sp.q ? await searchAccounts(sp.q, viewer, 12) : []} />
    </main>
  );
}
