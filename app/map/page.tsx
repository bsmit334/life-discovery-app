import { currentCity } from "@/lib/city";
import Nav from "@/components/Nav";
import MapView from "@/components/MapView";
import { matchPlaces } from "@/lib/nearby";
import { CITIES, cityOfId } from "@/lib/cities";
import { allPublished, getActivity } from "@/lib/services";
import { pageViewer } from "@/lib/session";
import { mapData } from "@/lib/social";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ place?: string; filter?: string; for?: string }> }) {
  const { user: u, id: viewer } = await pageViewer();
  const { place, filter, for: forId } = await searchParams;
  // "See all on the map" from an idea: only the places that suit it, in that idea's city.
  const idea = forId ? await getActivity(forId, viewer) : null;
  const own = cityOfId((idea?.id ?? place) || "any");
  const city = own === "any" ? await currentCity() : CITIES[own];
  const [data, matched] = await Promise.all([mapData(viewer, city.id), idea ? allPublished(city.id).then((all) => matchPlaces(idea.id, all, city.center)) : null]);
  const ids = matched && new Set([...(matched.do.length || matched.gear.length ? matched.do : matched.ask), ...matched.gear].map((a) => a.id));
  const focused = ids?.size ? ids : null;
  const places = focused ? data.places.filter((p) => focused.has(p.id)) : data.places;
  const posts = data.posts;
  return (
    <main>
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <MapView key={`${city.id}:${focused ? forId : ""}`} city={city} places={places} posts={posts} initialPlace={place} initialFilter={filter} focus={focused && idea ? { id: idea.id, title: idea.title } : undefined} />
    </main>
  );
}
