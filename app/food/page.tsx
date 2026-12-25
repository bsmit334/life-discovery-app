import { workingLink } from "@/lib/deadSites";
import { everydayRank, isMainstreamEatery } from "@/lib/chains";
import { currentCityId } from "@/lib/city";
import { TORONTO_EATERIES } from "@/lib/toronto";
import Link from "next/link";
import FoodGuide, { type EatCard } from "@/components/FoodGuide";
import FoodTabs from "@/components/food/FoodTabs";
import GuideCards from "@/components/GuideCards";
import RangeParam from "@/components/RangeParam";
import { meets, minutesIn, readRange } from "@/lib/ownRange";
import OwnCards from "@/components/own/OwnCards";
import { myGuides, sharedGuides } from "@/lib/ownGuides";
import { allPublished } from "@/lib/services";
import { unsplash } from "@/lib/photos";
import Nav from "@/components/Nav";
import { EATERIES } from "@/lib/eateries";
import { cuisinePhoto } from "@/lib/eateryPhotos";
import { after } from "next/server";
import { sitePhotoMap, siteLabel, warmSitePhotos } from "@/lib/sitephoto";
import { pageViewer } from "@/lib/session";
import { listBoard } from "@/lib/services";
import StoryRow from "@/components/StoryRow";

export const dynamic = "force-dynamic";
export const unstable_dynamicStaleTime = 300; // kept a while after a visit: lib/keptPages.ts

export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string; time?: string }> }) {
  // Anyone can browse; saving or planning asks a signed-out visitor to sign up.
  const { user: u, id: viewer } = await pageViewer();
  const sp = await searchParams;
  const cook = sp.tab === "cook";
  const tabs = <FoodTabs on={cook ? "cook" : "out"} />;
  if (cook) {
    const [all, mine, theirs] = await Promise.all([allPublished(), u ? myGuides(u.id, "recipe") : null, sharedGuides(viewer, "recipe")]);
    const recipes = all.filter((a) => a.id.startsWith("gd_recipe-"));
    const time = readRange(sp.time);
    const shown = time ? recipes.filter((a) => { const t = minutesIn(a.timeText); return t && meets(t, time); }) : recipes;
    return (
      <main className="page">
        <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
        <StoryRow current="/food" />
        <section className="guide-hero" style={{ backgroundImage: `linear-gradient(180deg,rgba(0,0,0,.15),rgba(0,0,0,.65)),url(${unsplash("1543352632-5a4b24e4d2a6", 1400, 0.4)})` }}>
          <div>
            <span className="guide-kicker">Recipes</span>
            <h1>Cook something new this week</h1>
            <p>{recipes.length} original recipes, from 12-minute ramen to a weekend of dumplings. Pick a night, cook it, post how it went.</p>
          </div>
        </section>
        {tabs}
        <div className="own-bar"><h2>My recipes</h2><Link href="/food/recipes/new" className="btn primary sm">Add a recipe</Link></div>
        {mine?.guides.length ? <OwnCards items={mine.guides} /> : <div className="own-empty"><p>Keep the recipes you love in one place: family ones, ones you made up, ones you found online. Only you can see them unless you share one.</p><Link href="/food/diary" className="linkish small">Want to write down what you eat too? Try the food diary</Link></div>}
        {theirs.length > 0 && <><h2 className="section-title">From members</h2><OwnCards items={theirs} by /></>}
        <h2 className="section-title">From Lively</h2>
        <div className="range-set"><RangeParam name="time" label="Start to finish" unit="min" own="My own" presets={[{ v: "", l: "Any" }, { v: "0-20", l: "Up to 20 min" }, { v: "0-45", l: "Up to 45 min" }, { v: "60+", l: "An hour or more" }]} /></div>
        {!shown.length && <p className="muted center" style={{ padding: 24 }}>No recipes take that long. Try a wider range.</p>}
        <GuideCards items={shown} meta={(a) => `${a.timeText} · ${a.costText}`} />
      </main>
    );
  }
  const city = await currentCityId();
  const list = city === "toronto" ? TORONTO_EATERIES : EATERIES;
  const board = u ? await listBoard(u.id) : [];
  const isEat = (id?: string) => !!id && (id.startsWith("eat_") || id.startsWith("tor_eat_"));
  const saved = board.filter((b) => isEat(b.activityId)).map((b) => b.activityId!);
  const tried = board.filter((b) => isEat(b.activityId) && b.state === "tried").map((b) => b.activityId!);
  const photos = await sitePhotoMap();
  after(() => warmSitePhotos());
  const places: EatCard[] = list.filter((e) => !isMainstreamEatery(e)).map((e) => ({ ...e, website: workingLink(e.website) ?? "" })).map((e) => ({
    id: e.id, name: e.name, kind: e.kind, cuisine: e.cuisine, area: e.area, address: e.address, lat: e.lat, lng: e.lng,
    website: e.website, hours: e.hours, chain: e.chain, diet: e.diet, patio: e.patio,
    ...(e.website && photos.has(e.id) ? { sitePhoto: photos.get(e.id), siteLabel: siteLabel(e.website) } : {}),
  }));
  // Chains are left out (Brenden: show new places, not ones people already know). Unusual
  // cuisines come first, in a different order each day so the top of the list isn't always "A".
  const day = new Date().toISOString().slice(0, 10);
  const h = (s: string) => { let x = 2166136261; for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619); return x >>> 0; };
  // Places with a real photo lead, because a wall of name tiles is hard to browse.
  places.sort((a, b) => Number(!a.sitePhoto) - Number(!b.sitePhoto) || everydayRank(a.cuisine) - everydayRank(b.cuisine) || h(day + a.id) - h(day + b.id));
  const counts = new Map<string, number>();
  for (const p of places) counts.set(p.cuisine, (counts.get(p.cuisine) ?? 0) + 1);
  const generic = new Set(["Restaurant", "Quick bite", "Drinks"]);
  const cuisines = [...counts].filter(([c]) => !generic.has(c)).sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count, photo: cuisinePhoto(name) }));
  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <StoryRow current="/food" />
      {tabs}
      <FoodGuide city={city} places={places} saved={saved} tried={tried} cuisines={cuisines} />
    </main>
  );
}
