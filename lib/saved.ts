// Your saved places in one list: everything on your Life Board that is somewhere you can go, with who's going soon.
// Nothing new is stored. It reads the Life Board, so a save made anywhere in Lively shows up here.
import { cityOfId, CITIES, type CityId } from "./cities";
import { cityToday, goingForAll, NOBODY } from "./going";
import { kindsOf } from "./mapKinds";
import { placeLine } from "./place";
import { activitiesByIds, listBoard } from "./services";
import type { SavedKind, SavedPlace, SavedPlaces } from "./savedKinds";
import type { Activity } from "./types";
import { usualSpots } from "./usual";

const BAR_KINDS = new Set(["bar-and-pub", "sports-bar", "cocktail-bar", "wine-bar", "irish-pub", "pub", "bar", "nightclub", "brewery", "karaoke"]);
/** Somewhere people go for the night: bars, pubs, clubs and anything listed under Nights out. */
export const isBar = (a: Activity) => a.category === "nightlife" || kindsOf(a).split(" ").some((k) => BAR_KINDS.has(k));
const isPlace = (a: Activity) => !!a.address || a.lat != null;
const kindOf = (a: Activity): SavedKind => (isBar(a) ? "bars" : a.category === "food" ? "food" : a.category === "movement" ? "active" : a.category === "travel" ? "trips" : "other");
export async function savedPlaces(userId: string, city: CityId): Promise<SavedPlaces> {
  const [board, usual] = await Promise.all([listBoard(userId), usualSpots(userId, cityToday())]);
  const saves = new Map(board.filter((b) => b.activityId).map((b) => [b.activityId!, b]));
  const ids = [...new Set([...usual.map((u) => u.activityId), ...saves.keys()])];
  const [acts, going] = await Promise.all([activitiesByIds(ids), goingForAll(ids, userId)]);
  const make = (id: string, times?: number): SavedPlace[] => {
    const a = acts.get(id);
    if (!a || !isPlace(a)) return [];
    const item = saves.get(id);
    const own = cityOfId(id);
    return [{
      activityId: id, title: a.title, address: a.address ?? a.location ?? "", media: a.media, kind: kindOf(a), city: own !== "any" && own !== city ? CITIES[own].name : undefined,
      been: item?.state === "tried" || item?.state === "ongoing", going: going.get(id) ?? NOBODY, times,
    }];
  };
  // This city first, then places with someone going, then the latest saves.
  const rank = (p: SavedPlace) => (p.city ? 4 : 0) + (p.going.people.length ? 0 : p.going.total ? 1 : 2);
  return {
    usual: usual.flatMap((u) => make(u.activityId, u.times)),
    places: [...saves.keys()].flatMap((id) => make(id)).sort((x, y) => rank(x) - rank(y)),
    own: board.filter((b) => !b.activityId && b.place && (b.place.address || b.place.name)).map((b) => ({ itemId: b.id, title: b.title, address: placeLine(b.place!) })),
  };
}

/** Which places on the map are yours. */
export async function savedIds(userId: string): Promise<string[]> {
  return (await listBoard(userId)).flatMap((b) => (b.activityId ? [b.activityId] : []));
}

/** Any listings as rows with who's going, for lists where you can say you're going without opening the page. */
export async function placeRows(places: Activity[], viewerId: string): Promise<SavedPlace[]> {
  const going = await goingForAll(places.map((a) => a.id), viewerId);
  return places.map((a) => ({ activityId: a.id, title: a.title, address: a.address ?? a.location ?? a.costText, media: a.media, kind: kindOf(a), been: false, going: going.get(a.id) ?? NOBODY }));
}
