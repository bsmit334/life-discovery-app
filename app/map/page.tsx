import { currentCity } from "@/lib/city";
import Nav from "@/components/Nav";
import MapView from "@/components/MapView";
import { requirePageUser } from "@/lib/session";
import { mapData } from "@/lib/social";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ place?: string; filter?: string }> }) {
  const u = await requirePageUser();
  const { place, filter } = await searchParams;
  const city = await currentCity();
  const { places, posts } = await mapData(u.id, city.id);
  return (
    <main>
      <Nav admin={u.role === "admin"} name={u.name} />
      <MapView key={city.id} city={city} places={places} posts={posts} initialPlace={place} initialFilter={filter} />
    </main>
  );
}
