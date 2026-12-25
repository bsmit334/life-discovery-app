// Collects someone's year for /recap/[year]: Journey entries, their own posts, and nights they said they were in.
// Only their own things. Notes, journals, albums, dates with someone and friends' names never go in.
import { mayPost } from "./boardPicture";
import { cityToday } from "./dates";
import { askStates } from "./dateAskStore";
import { db, type Row } from "./db";
import { photoOf } from "./growth";
import { listJourneyPhotos } from "./journey";
import { pictureSql } from "./postMedia";
import { activitiesByIds, listReflections } from "./services";
import { isDayName, kindOfNote, splitEntry, type YearData, type YearMoment } from "./yearKinds";

const none = () => [] as Row[];

export async function yearFor(userId: string, name: string, year: number): Promise<YearData> {
  const d = await db();
  const from = `${year}-01-01`, today = cityToday(), end = `${year}-12-31`, to = end < today ? end : today;
  const [entries, photos, posts, plans, nights, events] = await Promise.all([
    listReflections(userId),
    listJourneyPhotos(userId),
    d.query(`select p.id, p.created_at, ${pictureSql("p")} as picture from posts p where p.user_id = $1 and p.status = 'published' and not p.archived order by p.created_at`, [userId]).catch(none),
    d.query("select g.id, g.title, g.activity_id, g.plan_date::text as day from plan_members m join group_plans g on g.id = m.plan_id where m.user_id = $1 and m.status = 'in' and g.plan_date between $2::date and $3::date", [userId, from, to]).catch(none),
    d.query("select n.id, n.activity_id, n.night::text as day, a.title from night_plans n join activities a on a.id = n.activity_id where n.user_id = $1 and n.night between $2::date and $3::date", [userId, from, to]).catch(none),
    d.query("select e.id, e.title, e.activity_id, e.starts_on::text as day from city_event_rsvps r join city_events e on e.id = r.event_id where r.user_id = $1 and r.state = 'going' and coalesce(e.ends_on, e.starts_on) <= $3::date and e.starts_on >= $2::date", [userId, from, to]).catch(none),
  ]);
  // A date invite is between two people, so it never reaches a picture made to be shared.
  const dates = await askStates(d, plans.map((p) => p.id));
  const outings = plans.filter((p) => !dates.has(p.id));
  const inYear = entries.map((r) => ({ r, day: cityToday(new Date(r.createdAt)) })).filter((x) => x.day >= from && x.day <= end);
  const saved = inYear.flatMap(({ r }) => (r.boardItemId ? [r.boardItemId] : []));
  const [acts, items] = await Promise.all([
    activitiesByIds([...new Set([...inYear.map(({ r }) => r.activityId), ...outings.map((p) => p.activity_id), ...nights.map((n) => n.activity_id)].filter((x): x is string => !!x))]),
    saved.length ? d.query("select id, title from board_items where user_id = $1 and id = any($2::text[])", [userId, saved]) : none(),
  ]);
  const itemTitle = new Map(items.map((b) => [b.id as string, b.title as string]));
  const stock = (id?: string | null) => { const p = photoOf(id ? acts.get(id) : null); return mayPost(p, userId) ? p : undefined; };

  const seen = new Set<string>();
  const moments = inYear.sort((a, b) => a.day.localeCompare(b.day)).map(({ r, day }): YearMoment => {
    const a = r.activityId ? acts.get(r.activityId) : undefined;
    const known = (r.boardItemId && itemTitle.get(r.boardItemId)) || a?.title;
    const own = splitEntry(r.text), kind = known || r.activityId || r.boardItemId ? "first" : kindOfNote(own.note);
    // Going back to the same place doesn't make it new again.
    const place = kind === "place" || (!!a?.address && !seen.has(a.id));
    if (a) seen.add(a.id);
    return {
      id: r.id, from: "journey", title: known ?? (kind === "memory" && isDayName(own.title) ? "" : own.title), day, rating: r.enjoyment, first: kind === "first", place, night: kind === "night", trip: kind === "trip",
      photos: (photos.photos[r.id] ?? []).filter((p) => p.kind === "image" && mayPost(p.url, userId)).map((p) => p.url), stock: stock(r.activityId),
    };
  });
  const out = new Set<string>();
  const going = (rows: Row[]) => rows.forEach((p) => {
    // The same night can be a plan, an "I'm going" and an event.
    const key = `${p.day}:${p.activity_id ?? p.title}`;
    if (out.has(key)) return;
    out.add(key);
    moments.push({ id: p.id, from: "going", title: p.title, day: p.day, first: false, place: false, night: true, trip: false, photos: [], stock: stock(p.activity_id) });
  });
  going(outings); going(nights); going(events);
  for (const p of posts) {
    const day = cityToday(new Date(p.created_at));
    if (day >= from && day <= end && mayPost(p.picture, userId)) moments.push({ id: p.id, from: "post", title: "", day, first: false, place: false, night: false, trip: false, photos: [p.picture] });
  }
  const ids = outings.map((p) => p.id);
  const [f] = ids.length ? await d.query("select count(distinct user_id)::int as n from plan_members where plan_id = any($1::text[]) and user_id <> $2 and status = 'in'", [ids, userId]).catch(none) : [];
  return { year, name: name.trim().split(/\s+/)[0] ?? "", moments, friends: Number(f?.n ?? 0) };
}
