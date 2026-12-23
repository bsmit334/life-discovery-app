// Finding a listed place or an upcoming event to send in a chat or put in a poll.
import { listedAt } from "./cityEvents";
import { db } from "./db";
import { cityToday } from "./dates";
import { stopPhoto } from "./creatorGuides";
import { dayName } from "./chatKinds";
import { searchActivities } from "./services";

export interface Found { kind: "activity" | "cityEvent"; id: string; title: string; sub: string; image?: string; /** An event on one day only. */ date?: string }

export async function findForChat(q: string): Promise<Found[]> {
  const term = q.trim().replace(/[%_\\]/g, "").slice(0, 60);
  if (term.length < 2) return [];
  const [events, places] = await Promise.all([
    (await db()).query(
      `select id, title, venue, starts_on, ends_on, image_url, image_credit from city_events
        where status = 'published' and coalesce(ends_on, starts_on)::date >= $2::date and (title ilike $1 or venue ilike $1) order by starts_on limit 5`,
      [`%${term}%`, cityToday()],
    ),
    searchActivities(term, 10),
  ]);
  const iso = (v: unknown) => (v ? new Date(v as string).toISOString().slice(0, 10) : "");
  return [
    // A photo that needs a credit stays on the event's own page.
    ...events.map((e) => ({ ...e, now: listedAt(e.id, { title: e.title, venue: e.venue }) }) as Record<string, any>).map((e): Found => ({ kind: "cityEvent", id: e.id, title: e.now.title, sub: [e.starts_on && dayName(iso(e.starts_on)), e.now.venue].filter(Boolean).join(" · "), image: e.image_credit ? undefined : e.image_url || undefined, date: !e.ends_on || iso(e.ends_on) === iso(e.starts_on) ? iso(e.starts_on) : undefined })),
    ...places.map((a): Found => ({ kind: "activity", id: a.id, title: a.title, sub: (a.address || a.location || "").split(",").slice(0, 2).join(","), image: stopPhoto(a).photo })),
  ];
}
