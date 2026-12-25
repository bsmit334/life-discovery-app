import { currentCity } from "@/lib/city";
import Nav from "@/components/Nav";
import MapView from "@/components/MapView";
import { cleanMine } from "@/lib/mapMine";
import { goingNights } from "@/lib/going";
import { matchPlaces } from "@/lib/nearby";
import { CITIES, cityOfId } from "@/lib/cities";
import { getActivity, mapPlaces } from "@/lib/services";
import { pageViewer } from "@/lib/session";
import { picksFromParams } from "@/lib/mapFilters";
import { kindsOf } from "@/lib/mapKinds";
import { toPin } from "@/lib/mapPins";
import { mapPosts } from "@/lib/social";

export const dynamic = "force-dynamic";
export const unstable_dynamicStaleTime = 300; // kept a while after a visit: lib/keptPages.ts

export default async function Page({ searchParams }: { searchParams: Promise<{ place?: string; for?: string } & Record<string, string | string[] | undefined>> }) {
  const { user: u, id: viewer } = await pageViewer();
  const params = await searchParams;
  const { place, for: forId } = params;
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
      <MapView key={`${city.id}:${focused ? forId : ""}`} city={city} places={places} posts={posts} initialPlace={opened?.lat != null && opened.lng != null ? toPin(opened, true, { kinds: kindsOf(opened) }) : undefined} signedIn={!!u} nights={goingNights()} initialMine={cleanMine(params.mine)} initialPicks={picksFromParams(new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => typeof e[1] === "string")))} focus={focused && idea ? { id: idea.id, title: idea.title } : undefined} />
    </main>
  );
}
