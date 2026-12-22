import { currentCity } from "@/lib/city";
import Nav from "@/components/Nav";
import MapView from "@/components/MapView";
import { matchPlaces } from "@/lib/nearby";
import { CITIES, cityOfId } from "@/lib/cities";
import { getActivity, mapPlaces } from "@/lib/services";
import { pageViewer } from "@/lib/session";
import { toPin } from "@/lib/mapPins";
import { mapPosts } from "@/lib/social";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ place?: string; filter?: string; for?: string }> }) {
  const { user: u, id: viewer } = await pageViewer();
  const { place, filter, for: forId } = await searchParams;
  // "See all on the map" from an idea: only the places that suit it, in that idea's city.
  const idea = forId ? await getActivity(forId, viewer) : null;
  const own = cityOfId((idea?.id ?? place) || "any");
  const city = own === "any" ? await currentCity() : CITIES[own];
  const [posts, all, opened] = await Promise.all([mapPosts(viewer, city.id), idea ? mapPlaces(city.id) : [], place ? getActivity(place, viewer) : null]);
  const matched = idea && matchPlaces(idea.id, all, city.center);
  const ids = matched && new Set([...(matched.do.length || matched.gear.length ? matched.do : matched.ask), ...matched.gear].map((a) => a.id));
  const focused = ids?.size ? ids : null;
  // The whole city's pins are fetched by the map itself, so this page opens right away.
  const places = focused ? all.filter((p) => focused.has(p.id)).map((p) => toPin(p, true)) : null;
  return (
    <main>
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <MapView key={`${city.id}:${focused ? forId : ""}`} city={city} places={places} posts={posts} initialPlace={opened?.lat != null && opened.lng != null ? toPin(opened, true) : undefined} initialFilter={filter} focus={focused && idea ? { id: idea.id, title: idea.title } : undefined} />
    </main>
  );
}
