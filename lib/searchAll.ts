// One search for the whole app: Lively's own pages, people, places and ideas, events, skills, careers and
// programs, posts, boards, guides, and your own saves, boards, plans and chats.
//
// Privacy: a search never shows more than the page it links to. Your own things are only read for you.
// Other people's posts, boards and guides leave out anyone blocked either way, suspended or kept out, and
// anyone who took themselves out of search (unless they follow you). What people type is never stored.
import { pictureSql } from "./postMedia";
import { REAL_ACCOUNT } from "./accountReview";
import { APP_PAGES } from "./appPages";
import { CAREERS } from "./careers/data";
import { OCCUPATIONS } from "./careers/catalog";
import { careerPhoto } from "./careers/photos";
import { CITIES, eventCitySql, todayIn, type CityId } from "./cities";
import { listedAt } from "./cityEvents";
import { stopPhoto } from "./creatorGuides";
import { db } from "./db";
import { missingTable } from "./errors";
import { mutualSql, notBlockedSql } from "./going";
import { HUSTLES } from "./hustles";
import { FINDABLE, searchAccounts } from "./people";
import { smallPhoto } from "./photoSize";
import { unsplash } from "./photos";
import { levelText, PROGRAMS, programHref, programActivityId } from "./programs";
import { keyTerms, matchScore, searchActivities, searchTerms } from "./search";
import { askedFor, type Asked } from "./searchWhen";
import { SEARCH_GROUPS, type SearchGroup, type SearchGroupId, type SearchHit } from "./searchKinds";
import { allPublished } from "./services";
import { skillPhoto } from "./skillPhotos";
import { SKILLS, skillHref } from "./skills";
import { CATEGORY_LABELS, type Activity } from "./types";

export interface Searcher { id: string; guest: boolean; admin?: boolean }

const thumb = (url: string | null | undefined) => (url ? smallPhoto(url, 160) : undefined);
const day = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : v ? String(v).slice(0, 10) : "");
const nice = (d: string) => (d ? new Date(`${d}T12:00:00Z`).toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }) : "");
const join = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(" · ");
const best = (hits: SearchHit[]) => hits.sort((a, b) => b.score - a.score);

// ---------- things that live in the code ----------

function appHits(terms: string[], who: Searcher): SearchHit[] {
  return APP_PAGES.filter((p) => (!p.member || !who.guest) && (!p.admin || who.admin)).flatMap((p) => {
    const score = matchScore(terms, { title: p.title, also: p.also, rest: p.about });
    return score ? [{ key: `app:${p.href}`, group: "app" as const, title: p.title, sub: p.about, href: p.href, icon: p.icon, score }] : [];
  });
}

/** Listings that are really a page of their own: side hustles and training programs. They show with skills and careers. */
const ownPage = new Set([...HUSTLES.map((h) => `gd_hustle-${h.id}`), ...PROGRAMS.map(programActivityId)]);
export const hasOwnPage = (activityId: string) => ownPage.has(activityId);

function learnHits(terms: string[]): SearchHit[] {
  const out: SearchHit[] = [];
  const add = (h: Omit<SearchHit, "group">) => { if (h.score) out.push({ ...h, group: "learn" }); };
  for (const s of SKILLS) add({ key: `skill:${s.id}`, title: s.name, sub: "Skill", href: skillHref(s.id), image: skillPhoto(s.id, 160, 1), icon: "star", score: matchScore(terms, { title: s.name, also: s.also }) });
  for (const c of CAREERS) add({ key: `career:${c.id}`, title: c.title, sub: join("Career", c.oneLiner), href: `/careers/${c.id}`, image: thumb(careerPhoto(c.id, 160, 1)), icon: "trend", score: matchScore(terms, { title: c.title, also: [c.jobBank], rest: `${c.oneLiner} ${c.skills.join(" ")}` }) });
  for (const h of HUSTLES) add({ key: `hustle:${h.id}`, title: h.title, sub: join(h.kind === "skill" ? "Skill that can pay" : "Side hustle", h.summary), href: `/hustles/${h.id}`, image: unsplash(h.photo, 160, 1), icon: "money", score: matchScore(terms, { title: h.title, kind: h.tags.join(" "), rest: h.summary }) });
  for (const p of PROGRAMS) add({ key: `program:${p.id}`, title: p.title, sub: join("Training program", levelText(p), `${p.days} days a week`), href: programHref(p), image: unsplash(p.photo, 160, 1), icon: "trend", score: matchScore(terms, { title: p.title, also: [p.sport ?? ""], kind: `${p.goals.join(" ")} ${p.kitText} training program workout`, rest: p.summary }) });
  // The full list of jobs: by name only, and not the ones we already have a guide for.
  for (const o of OCCUPATIONS) {
    if (o.careerId) continue;
    const score = Math.min(70, matchScore(terms, { title: o.title, also: o.also }));
    if (score) add({ key: `job:${o.code}`, title: o.title, sub: "Job", href: `/careers/all?q=${encodeURIComponent(o.title)}`, icon: "trend", score: score - 5 });
  }
  return out;
}

/** Something to do anywhere, not one address. */
const isIdea = (a: Activity) => /^(idea|gd)_/.test(a.id);
const placeHit = (a: Activity, terms: string[]): SearchHit => ({
  key: `activity:${a.id}`, group: "places", title: a.title, icon: isIdea(a) ? "spark" : "pin", image: thumb(stopPhoto(a).photo), href: `/activity/${a.id}`,
  sub: join(CATEGORY_LABELS[a.category], a.address ?? a.location),
  score: Math.max(20, matchScore(terms, { title: a.title, kind: `${a.tags.join(" ")} ${CATEGORY_LABELS[a.category]} ${a.costText}` })) + Math.min(1, a.quality / 10)
    // An idea with the same name as a skill or career ("Guitar") comes just after that page.
    - (isIdea(a) ? 3 : 0),
});

// ---------- things in the database ----------

type Row = Record<string, any>;
const ACCENTED = "áàâäãåçéèêëíìîïñóòôöõúùûüýÿ", PLAIN = "aaaaaaceeeeiiiinooooouuuuyy";
/** SQL: every word in $2 starts a word somewhere in `text`. The words are only ever a-z and 0-9. */
const hasTerms = (text: string) => `(select bool_and(translate(lower(${text}), '${ACCENTED}', '${PLAIN}') ~ ('\\m' || t)) from unnest($2::text[]) t)`;

async function rows(sql: string, params: unknown[]): Promise<Row[]> {
  try {
    return await (await db()).query(sql, params);
  } catch (e) {
    if (missingTable(e)) return []; // a database update that hasn't been run yet
    throw e;
  }
}

/** Your saves, boards, plans, chats, recipes and fitness plans. */
async function yourHits(terms: string[], who: Searcher): Promise<SearchHit[]> {
  if (who.guest) return [];
  const found = await rows(
    `select * from (
       select 'board' as kind, lb.id, lb.name as title, case when lb.user_id = $1 then '' else ou.name end as extra, case when lb.style->>'album' = 'true' then 'album' end as ref, null::date as on_day, '' as words
         from life_boards lb join users ou on ou.id = lb.user_id
        where lb.user_id = $1 or exists (select 1 from life_board_members m where m.board_id = lb.id and m.user_id = $1)
       union all
       select 'save', b.id, b.title, b.theme, b.activity_id, null::date, '' from board_items b where b.user_id = $1
       union all
       select 'plan', g.id, g.title, g.time_text, null::text, g.plan_date, coalesce(a.title, '') from group_plans g
         join plan_members m on m.plan_id = g.id and m.user_id = $1 left join activities a on a.id = g.activity_id
       union all
       select 'shared', s.id, s.title, '', null::text, null::date, '' from shared_boards s join shared_board_members m on m.board_id = s.id and m.user_id = $1
       union all
       select 'chat', c.id, coalesce(nullif(c.title, ''), p.title), '', null::text, null::date, '' from group_chats c
         join group_chat_members m on m.chat_id = c.id and m.user_id = $1 and m.status in ('active','invited') left join group_plans p on p.id = c.plan_id
       union all
       select o.kind, o.id, o.title, '', null::text, null::date, '' from own_guides o where o.user_id = $1
     ) x where ${hasTerms("x.title || ' ' || x.words")} limit 200`,
    [who.id, terms],
  );
  return found.map((r): SearchHit => {
    const base = { key: `${r.kind}:${r.id}`, group: "yours" as const, title: r.title as string, score: matchScore(terms, { title: r.title, rest: r.words }) + 3 };
    switch (r.kind) {
      case "board": return { ...base, sub: r.ref ? "Shared album" : r.extra ? `Board you share with ${r.extra}` : "Your board", href: `/board?b=${r.id}`, icon: r.ref ? "image" : "board" };
      // A save opens the place itself, so it stands in for that place in the results.
      case "save": return { ...base, ...(r.ref && { key: `activity:${r.ref}` }), sub: "On your Life Board", href: r.ref ? `/activity/${r.ref}` : "/board", icon: "bookmarked" };
      case "plan": return { ...base, sub: join("Plan", nice(day(r.on_day)), r.extra), href: `/plan/${r.id}`, icon: "calendar" };
      case "shared": return { ...base, sub: "Shared board", href: `/shared/${r.id}`, icon: "people" };
      case "chat": return { ...base, sub: "Group chat", href: `/messages/g/${r.id}`, icon: "chat" };
      case "recipe": return { ...base, sub: "Your recipe", href: `/food/recipes/${r.id}`, icon: "note" };
      default: return { ...base, sub: "Your fitness plan", href: `/gym/plans/${r.id}`, icon: "trend" };
    }
  });
}

/** What other people have shared, and what's coming up. */
async function sharedHits(terms: string[], who: Searcher, city: CityId): Promise<SearchHit[]> {
  if (!terms.length) return [];
  const author = `${REAL_ACCOUNT} and ${FINDABLE} and u.username is not null and u.suspended_at is null and ${notBlockedSql("$1", "u.id")}`;
  const guestSafe = "($1 <> 'guest' or u.is_demo or u.account_type in ('creator','business'))";
  // One read per kind, so none can crowd out another. Newest first within each.
  const kinds = [
    `select 'post' as kind, p.id, p.caption as title, coalesce(a.title, '') as words, u.username, u.name as by_name, ${pictureSql("p")} as image, p.media_kind as extra, null::date as on_day, p.created_at as at
       from posts p join users u on u.id = p.user_id left join activities a on a.id = p.activity_id and a.status = 'published'
      where p.status = 'published' and not p.archived and ${guestSafe} and ${author} and ${hasTerms("p.caption || ' ' || coalesce(a.title, '')")}`,
    `select 'guide', g.id, g.title, g.intro, u.username, u.name, null::text, g.kind, null::date, g.updated_at
       from creator_guides g join users u on u.id = g.user_id
      where g.status = 'published' and u.account_type = 'creator' and g.user_id <> $1 and ${author} and ${hasTerms("g.title || ' ' || g.intro")}`,
    `select o.kind, o.id, o.title, '', u.username, u.name, o.data->>'photo', '', null::date, o.updated_at
       from own_guides o join users u on u.id = o.user_id
      where o.shared and o.hidden_at is null and o.user_id <> $1 and ($1 <> 'guest' or u.account_type in ('creator','business')) and ${author} and ${hasTerms("o.title")}`,
    `select 'item', i.id, i.title, i.venue || ' ' || u.name, u.username, u.name, i.image_url, i.venue, i.item_date, i.created_at
       from page_items i join page_sections s on s.id = i.section_id join users u on u.id = s.user_id
      where i.status = 'published' and s.status = 'published' and u.account_type = 'business' and (i.item_date is null or i.item_date >= $3::date) and ${author} and ${hasTerms("i.title || ' ' || i.venue || ' ' || u.name")}`,
    ...(who.guest ? [] : [`select 'board', lb.id, lb.name, '', u.username, u.name, null::text, '', null::date, lb.updated_at
       from life_boards lb join users u on u.id = lb.user_id
      where lb.user_id <> $1 and (lb.visibility = 'public' or (lb.visibility = 'friends' and ${mutualSql("$1", "lb.user_id")})) and ${author} and ${hasTerms("lb.name")}`]),
  ];
  const found = await rows(kinds.map((sql, i) => `(select * from (${sql}) k${i} order by 10 desc limit 40)`).join(" union all "), [who.id, terms, todayIn(city)]);
  return found.map((r): SearchHit => {
    const score = matchScore(terms, { title: r.title, rest: r.words });
    const by = r.username ? `@${r.username}` : "";
    const base = { key: `${r.kind}:${r.id}`, title: r.title as string, score, image: thumb(r.image) };
    switch (r.kind) {
      // Captions are long and rarely a name, so a post never outranks the thing it's about.
      case "post": return { ...base, group: "posts", title: r.title || r.words, sub: join(r.extra === "video" ? "Video" : "Post", by), href: `/p/${r.id}`, icon: r.extra === "video" ? "reels" : "image", score: Math.min(score, 55) };
      case "guide": return { ...base, group: "shared", sub: join(r.extra === "day" ? "Day plan" : "Guide", by), href: `/g/${r.id}`, icon: "note" };
      case "recipe": return { ...base, group: "shared", sub: join("Recipe", by), href: `/food/recipes/${r.id}`, icon: "note" };
      case "program": return { ...base, group: "shared", sub: join("Fitness plan", by), href: `/gym/plans/${r.id}`, icon: "trend" };
      case "board": return { ...base, group: "shared", sub: join("Board", by), href: `/u/${r.username}?tab=board&board=${r.id}`, icon: "board" };
      default: return { ...base, group: "events", sub: join(nice(day(r.on_day)), r.by_name), href: `/u/${r.username}/i/${r.id}`, icon: r.on_day ? "calendar" : "store" };
    }
  });
}

/** What people call each type of event, beyond its own title. */
const EVENT_WORDS = `case when e.tags ? 'music' then 'live music concert gig show' when e.tags ? 'comedy' then 'comedy stand up standup show' when e.tags ? 'theatre' then 'theatre theater play musical show'
  when e.tags ? 'sports' then 'sport game match' when e.tags ? 'nightlife' then 'nightlife party club night out' when e.tags ? 'market' then 'market' else '' end || ' ' || (e.tags)::text`;

/** Something already running shows how long it's still on, not the day it began. */
const eventDay = (r: Row, today: string) => {
  const start = day(r.on_day), end = day(r.last_day);
  return end && start < today ? (end === today ? "Last day today" : `On now until ${nice(end)}`) : nice(start);
};

/** Events in the city, soonest first. With a day, only what's on then, and those lead the results. */
async function eventHits({ terms, from, to }: Asked, city: CityId): Promise<SearchHit[]> {
  const find = (start: string, end: string | null) => rows(
    `select e.id, e.title, e.venue, e.venue || ' ' || e.summary as words, ${EVENT_WORDS} as kind, e.starts_on::date as on_day, e.ends_on::date as last_day from city_events e
      where e.status = 'published' and coalesce(e.ends_on, e.starts_on)::date >= $1::date and ($3::date is null or e.starts_on::date <= $3::date) and ${eventCitySql(city)}
        and (cardinality($2::text[]) = 0 or ${hasTerms(`e.title || ' ' || e.venue || ' ' || e.summary || ' ' || ${EVENT_WORDS}`)})
      order by e.starts_on, e.id limit 40`, [start, terms, end]);
  const that = from ? await find(from, to ?? from) : [];
  // Nothing that day: the next ones still help, and each shows its date.
  const found = that.length ? that : from && !terms.length ? [] : await find(todayIn(city), null);
  return found.map((r): SearchHit => {
    const at = listedAt(r.id, { title: r.title, venue: r.venue });
    const score = matchScore(terms, { title: r.title, kind: r.kind, rest: r.words });
    return { key: `event:${r.id}`, group: "events", title: at.title, sub: join(eventDay(r, todayIn(city)), at.venue), href: `/events/${r.id}`, icon: "calendar", score: that.length ? Math.max(90, score) : from ? Math.max(62, score) : score };
  });
}

async function peopleHits(q: string, terms: string[], who: Searcher): Promise<SearchHit[]> {
  return (await searchAccounts(q, who.id, 20)).map((p) => ({
    key: `person:${p.id}`, group: "people" as const, title: p.name, href: `/u/${p.username}`, icon: "user",
    sub: join(`@${p.username}`, p.accountType === "business" ? "Business" : p.accountType === "creator" ? "Creator" : "", p.isFollowing && "Following"),
    person: { name: p.name, username: p.username, avatarUrl: p.avatarUrl },
    // Found by the middle of a name still counts. People you follow come before strangers.
    score: Math.max(25, matchScore(terms, { title: p.name, also: [p.username] })) + (p.isFollowing ? 6 : 0),
  }));
}

// ---------- the search ----------

/**
 * Everything that answers `q`, in groups, the group with the best match first. `skip` leaves groups out:
 * Find friends already shows people.
 */
export async function searchEverything(q: string, who: Searcher, city: CityId, opts: { skip?: SearchGroupId[]; perGroup?: number } = {}): Promise<SearchGroup[]> {
  const typed = q.trim().slice(0, 100);
  const all = keyTerms(searchTerms(typed));
  if (!all.length) return [];
  const at = typed.startsWith("@"); // "@sam" asks for a person
  const asked = askedFor(typed, todayIn(city), CITIES[city].name);
  const { terms } = asked;
  const want = (g: SearchGroupId) => !opts.skip?.includes(g);
  const [people, yours, shared, events, listings] = await Promise.all([
    want("people") ? peopleHits(typed, all, who) : [],
    at || !want("yours") ? [] : yourHits(all, who),
    at ? [] : sharedHits(terms, who, city),
    at || !want("events") ? [] : eventHits(asked, city),
    at || !want("places") || !terms.length ? [] : allPublished(city),
  ]);
  const places = searchActivities(listings, terms, 120).filter((a) => !ownPage.has(a.id)).map((a) => placeHit(a, asked.from ? terms : all));
  const code = at ? [] : [...appHits(all, who),
    // "Things to do tonight" on a quiet night still leads somewhere: swiping, free places, ideas.
    ...(asked.todo && !terms.length ? appHits(searchTerms("things"), who).map((h) => ({ ...h, score: Math.min(h.score, 60) })) : []),
    ...(asked.todo ? [] : learnHits(terms).map((h) => (asked.from ? { ...h, score: Math.min(h.score, 55) } : h)))];
  // A day with nothing else to go on is answered by What's on, whatever else is found.
  if (!at && asked.from) code.unshift({ key: "app:/events", group: "app", title: "What's on", sub: events.some((h) => h.score >= 90) || !terms.length ? "Everything coming up in your city" : "No matching event listed for then. See everything coming up", href: "/events", icon: "calendar", score: 88 });
  const seen = new Set<string>();
  const hits = [...yours, ...code, ...people, ...places, ...events, ...shared].filter((h) => want(h.group) && !seen.has(h.key) && !!seen.add(h.key));
  return SEARCH_GROUPS
    .map((g) => ({ ...g, hits: best(hits.filter((h) => h.group === g.id)).slice(0, opts.perGroup ?? 60) }))
    .filter((g) => g.hits.length)
    .sort((a, b) => b.hits[0].score - a.hits[0].score);
}

/** The short list under a search box: the best few from everywhere, never all of one kind when others match too. */
export function topHits(groups: SearchGroup[], max = 8, each = 3): SearchHit[] {
  // Words found only in a description don't push out a match by name.
  const lead = groups.map((g) => g.hits.slice(0, each).filter((h) => h.score >= 40));
  const first = lead.flat();
  const more = groups.flatMap((g, i) => g.hits.slice(lead[i].length));
  const order = (list: SearchHit[]) => best([...list]);
  return [...order(first), ...order(more)].slice(0, max);
}
