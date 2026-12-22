// Business page sections: a schedule, events, products or featured items, kept apart from posts.
//  - Only business accounts have them. They're public, like the rest of a business page.
//  - Buying and tickets happen on the business's own site: Lively only links there.
//  - A schedule can be followed (a reminder the day before, and word when a date moves), sent to a chat
//    as a card, or added to a phone calendar. Inviting friends to a date makes an ordinary plan (lib/friends.ts).
//  - A business sees how many people follow, never who.
import { db, newId, now, type Row, type Tx } from "./db";
import { addDays, cityToday } from "./dates";
import { AppError, missingTable, notSwitchedOn } from "./errors";
import { notBlockedSql } from "./going";
import { screenText } from "./moderationServer";
import { notify } from "./notifications";
import { KIND_INFO, MAX_ITEMS, MAX_SECTIONS, SECTION_KINDS, dayLabel, makeDate, whenLabel, type PageItem, type PageSection, type SectionKind } from "./pageKinds";
import { afterResponse } from "./push";
import { limit } from "./rateLimit";
import { kindOfPath, objectExists, ownsPath, publicUrl, removeObject } from "./storage";

const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\r\n/g, "\n").trim().slice(0, max) : "");
const oneLine = (v: unknown, max: number) => text(v, max * 2).replace(/\s+/g, " ").slice(0, max).trim();
const day = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : v ? String(v).slice(0, 10) : undefined);

async function guard<T>(fn: () => Promise<T>, fallback?: T): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (!missingTable(e)) throw e;
    if (fallback !== undefined) return fallback;
    throw notSwitchedOn();
  }
}

const toItem = (r: Row): PageItem => ({
  id: r.id, sectionId: r.section_id, title: r.title, detail: r.detail, url: r.url ?? undefined, priceText: r.price_text, imageUrl: r.image_url ?? undefined,
  date: day(r.item_date), startTime: r.start_time ?? undefined, endTime: r.end_time ?? undefined, venue: r.venue, activityId: r.activity_id ?? undefined,
  side: r.side ?? undefined, result: r.result, status: r.status,
});

/** SQL: `u` is a business whose page viewer $1 can see. */
const OPEN_PAGE = `u.account_type = 'business' and u.username is not null and u.suspended_at is null and ${notBlockedSql("$1", "u.id")}`;

// ---------- reading ----------

/** Everything on someone's page, in their order. Hidden things only show to their owner. */
export async function pageSections(ownerId: string, viewerId: string): Promise<PageSection[]> {
  return guard(async () => {
    const d = await db();
    const mine = ownerId === viewerId;
    const sections = await d.query(
      `select s.*, (select count(*)::int from page_section_follows f where f.section_id = s.id) as followers,
              exists (select 1 from page_section_follows f where f.section_id = s.id and f.user_id = $1) as following
         from page_sections s join users u on u.id = s.user_id
        where s.user_id = $2 and ${OPEN_PAGE} and ($3 or s.status = 'published') order by s.position, s.created_at`,
      [viewerId, ownerId, mine],
    );
    if (!sections.length) return [];
    const items = (await d.query(
      "select * from page_items where section_id = any($1::text[]) and ($2 or status <> 'hidden') order by position, created_at",
      [sections.map((s) => s.id), mine],
    )).map(toItem);
    return sections.map((s) => ({ id: s.id, kind: s.kind, title: s.title, status: s.status, followers: s.followers, following: s.following, items: items.filter((i) => i.sectionId === s.id) }));
  }, []);
}

/** The next few dates across a page's schedules and events. */
export function nextDates(sections: PageSection[], n = 3, today = cityToday()): PageItem[] {
  return sections.filter((s) => KIND_INFO[s.kind].dated && s.status === "published").flatMap((s) => s.items)
    .filter((i) => i.date && i.date >= today && i.status === "published")
    .sort((a, b) => `${a.date} ${a.startTime ?? "99"}`.localeCompare(`${b.date} ${b.startTime ?? "99"}`)).slice(0, n);
}

export interface PageOwner { id: string; username: string; name: string; avatarUrl?: string }
const ownerOf = (r: Row): PageOwner => ({ id: r.o_id, username: r.o_username, name: r.o_name, avatarUrl: r.o_avatar ?? undefined });
const OWNER_COLS = "u.id as o_id, u.username as o_username, u.name as o_name, u.avatar_url as o_avatar";

/** One item with who it belongs to, if this viewer can see it. */
export async function pageItem(itemId: string, viewerId: string, tx?: Tx): Promise<{ item: PageItem; section: { id: string; kind: SectionKind; title: string }; owner: PageOwner } | null> {
  return guard(async () => {
    const [r] = await (tx ?? (await db())).query(
      `select i.*, s.kind as s_kind, s.title as s_title, ${OWNER_COLS} from page_items i join page_sections s on s.id = i.section_id join users u on u.id = s.user_id
        where i.id = $2 and ${OPEN_PAGE} and (u.id = $1 or (i.status <> 'hidden' and s.status = 'published'))`,
      [viewerId, itemId],
    );
    return r ? { item: toItem(r), section: { id: r.section_id, kind: r.s_kind, title: r.s_title }, owner: ownerOf(r) } : null;
  }, null);
}

export async function pageSection(sectionId: string, viewerId: string, tx?: Tx): Promise<{ section: { id: string; kind: SectionKind; title: string }; owner: PageOwner; items: PageItem[] } | null> {
  return guard(async () => {
    const d = tx ?? (await db());
    const [s] = await d.query(
      `select s.*, ${OWNER_COLS} from page_sections s join users u on u.id = s.user_id where s.id = $2 and ${OPEN_PAGE} and (u.id = $1 or s.status = 'published')`,
      [viewerId, sectionId],
    );
    if (!s) return null;
    const items = (await d.query("select * from page_items where section_id = $1 and status <> 'hidden' order by item_date nulls last, start_time nulls last, position", [sectionId])).map(toItem);
    return { section: { id: s.id, kind: s.kind, title: s.title }, owner: ownerOf(s), items };
  }, null);
}

export const itemPath = (owner: { username: string }, itemId: string) => `/u/${owner.username}/i/${itemId}`;
export const sectionPath = (owner: { username: string }, sectionId: string) => `/u/${owner.username}/s/${sectionId}`;

// ---------- the owner's tools ----------

async function mySection(tx: Tx, userId: string, sectionId: string, lock = false): Promise<Row> {
  const [s] = await tx.query(`select s.*, u.name as owner_name, u.username, u.account_type from page_sections s join users u on u.id = s.user_id where s.id = $1 and s.user_id = $2${lock ? " for update of s" : ""}`, [sectionId, userId]);
  if (!s) throw new AppError(404, "Section not found.");
  if (s.account_type !== "business") throw new AppError(403, "Sections are for business accounts.");
  return s;
}

/** These words are public right away, so anything doubtful is refused with a chance to reword it. */
async function checkWords(userId: string, words: string) {
  if (!words.trim()) return;
  const v = await screenText(userId, "profile", words);
  if (v.action === "hold" && ["slur", "insult", "sensitive", "spam"].includes(v.reason)) {
    throw new AppError(400, "Please reword that. Some of those words aren't allowed on business pages. If we got it wrong, tell us from the Contact page.");
  }
}

export async function addSection(userId: string, input: { kind?: unknown; title?: unknown }): Promise<PageSection> {
  const kind = SECTION_KINDS.find((k) => k === input.kind);
  if (!kind) throw new AppError(400, "Pick what kind of section to add.");
  const title = oneLine(input.title, 30) || KIND_INFO[kind].label;
  await checkWords(userId, title);
  return guard(async () => {
    const id = newId("psc");
    await (await db()).transaction(async (tx) => {
      // Locked, so two taps can't both slip under the limit.
      const [u] = await tx.query("select account_type from users where id = $1 for update", [userId]);
      if (u?.account_type !== "business") throw new AppError(403, "Sections are for business accounts. You can switch your account type in Settings.");
      const [{ n, last }] = await tx.query("select count(*)::int as n, coalesce(max(position), 0)::int as last from page_sections where user_id = $1", [userId]);
      if (n >= MAX_SECTIONS) throw new AppError(400, `A page can have ${MAX_SECTIONS} sections. Remove one first.`);
      await tx.query("insert into page_sections (id, user_id, kind, title, position, created_at, updated_at) values ($1,$2,$3,$4,$5,$6,$6)", [id, userId, kind, title, last + 1, now()]);
    });
    return { id, kind, title, status: "published", items: [], followers: 0, following: false };
  });
}

/** Swap with the neighbour before (-1) or after (1), and renumber so the order is always clean. */
async function move(tx: Tx, table: "page_sections" | "page_items", col: "user_id" | "section_id", owner: string, id: string, by: number) {
  const ids = (await tx.query(`select id from ${table} where ${col} = $1 order by position, created_at for update`, [owner])).map((r) => r.id as string);
  const at = ids.indexOf(id);
  const to = at + (by < 0 ? -1 : 1);
  if (at < 0 || to < 0 || to >= ids.length) return;
  [ids[at], ids[to]] = [ids[to], ids[at]];
  await tx.query(`update ${table} t set position = o.n from unnest($1::text[]) with ordinality as o(id, n) where t.id = o.id`, [ids]);
}

export async function updateSection(userId: string, sectionId: string, input: { title?: unknown; move?: unknown }) {
  const title = input.title === undefined ? undefined : oneLine(input.title, 30);
  if (title === "") throw new AppError(400, "Give the section a name.");
  if (title) await checkWords(userId, title);
  await guard(async () => (await db()).transaction(async (tx) => {
    await mySection(tx, userId, sectionId);
    if (title) await tx.query("update page_sections set title = $2, updated_at = $3 where id = $1", [sectionId, title, now()]);
    if (typeof input.move === "number" && input.move) await move(tx, "page_sections", "user_id", userId, sectionId, input.move);
  }));
}

export async function removeSection(userId: string, sectionId: string) {
  const files = await guard(async () => (await db()).transaction(async (tx) => {
    await mySection(tx, userId, sectionId, true);
    const ahead = await tx.query("select 1 from page_items i join group_plans g on g.page_item_id = i.id where i.section_id = $1 and i.item_date >= $2 limit 1", [sectionId, cityToday()]);
    if (ahead.length) throw new AppError(400, "People have made plans for dates in this section. Mark those dates as cancelled first so they hear about it.");
    const rows = await tx.query("select image_path from page_items where section_id = $1 and image_path is not null", [sectionId]);
    await tx.query("delete from page_sections where id = $1", [sectionId]);
    return rows.map((r) => r.image_path as string);
  }));
  await Promise.all(files.map(removeObject));
}

export interface ItemInput {
  title?: unknown; detail?: unknown; url?: unknown; priceText?: unknown; date?: unknown; startTime?: unknown; endTime?: unknown;
  venue?: unknown; side?: unknown; result?: unknown; cancelled?: unknown; imagePath?: unknown;
}
interface CleanItem { title: string; detail: string; url: string | null; price_text: string; item_date: string | null; start_time: string | null; end_time: string | null; venue: string; side: string | null; result: string }

const cleanTime = (v: unknown, what: string) => {
  if (v === undefined || v === null || v === "") return null;
  if (typeof v !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) throw new AppError(400, `Check the ${what}.`);
  return v;
};

function cleanItem(kind: SectionKind, i: ItemInput): CleanItem {
  const title = oneLine(i.title, 100);
  if (!title) throw new AppError(400, "Add a name.");
  let url: string | null = text(i.url, 500) || null;
  if (url) {
    if (!/^[a-z][a-z0-9+.-]*:/i.test(url)) url = `https://${url}`;
    let ok = false;
    try { const u = new URL(url); ok = u.protocol === "https:" && u.hostname.includes(".") && !u.username; } catch { /* not a link */ }
    if (!ok) throw new AppError(400, "Links need to be a normal web address starting with https://");
  }
  const { dated } = KIND_INFO[kind];
  let date: string | null = null;
  if (dated) {
    const m = typeof i.date === "string" ? i.date.match(/^(\d{4})-(\d{2})-(\d{2})$/) : null;
    date = m ? makeDate(+m[1], +m[2], +m[3]) : null;
    if (!date) throw new AppError(400, `Pick a date for ${title}.`);
    const today = cityToday();
    if (date < addDays(today, -400) || date > addDays(today, 730)) throw new AppError(400, `Check the year for ${title}.`);
  }
  const start = dated ? cleanTime(i.startTime, "start time") : null;
  return {
    title, detail: text(i.detail, 600), url, price_text: oneLine(i.priceText, 40), item_date: date, start_time: start, end_time: start ? cleanTime(i.endTime, "end time") : null,
    venue: dated ? oneLine(i.venue, 120) : "", side: kind === "schedule" && (i.side === "home" || i.side === "away") ? i.side : null, result: kind === "schedule" ? oneLine(i.result, 40) : "",
  };
}
const wordsOf = (c: CleanItem) => [c.title, c.detail, c.price_text, c.venue, c.result].filter(Boolean).join("\n");

async function cleanImage(userId: string, v: unknown): Promise<string | null | undefined> {
  if (v === undefined || v === null) return v as null | undefined;
  if (typeof v !== "string" || !ownsPath(userId, v) || kindOfPath(v) !== "image") throw new AppError(400, "Pick a photo.");
  if (!(await objectExists(v))) throw new AppError(400, "That photo didn't finish uploading. Try again.");
  return v;
}

/** If the venue is a place on Lively, link the two so the item page can show it. */
async function placeCalled(tx: Tx, venue: string): Promise<string | null> {
  if (!venue) return null;
  const rows = await tx.query("select id from activities where status = 'published' and address is not null and lower(title) = lower($1) limit 2", [venue]);
  return rows.length === 1 ? rows[0].id : null;
}

/** Add one item, or a whole pasted schedule. All or nothing. */
export async function addItems(userId: string, sectionId: string, inputs: ItemInput[]): Promise<PageItem[]> {
  if (!inputs.length) throw new AppError(400, "Nothing to add yet.");
  if (inputs.length > MAX_ITEMS) throw new AppError(400, `You can add ${MAX_ITEMS} at a time.`);
  const d = await db();
  const section = await guard(() => mySection(d, userId, sectionId));
  await limit("page-items", userId, 120, 60, "That's a lot of changes at once. Try again in a bit.");
  const items = inputs.map((i) => cleanItem(section.kind, i && typeof i === "object" ? i : {}));
  await checkWords(userId, items.map(wordsOf).join("\n"));
  const image = inputs.length === 1 ? await cleanImage(userId, inputs[0].imagePath) : null;
  return guard(async () => d.transaction(async (tx) => {
    await mySection(tx, userId, sectionId, true);
    const [{ n, last }] = await tx.query("select count(*)::int as n, coalesce(max(position), 0)::int as last from page_items where section_id = $1", [sectionId]);
    if (n + items.length > MAX_ITEMS) throw new AppError(400, `A section can hold ${MAX_ITEMS} items. Remove some old ones first.`);
    const places = new Map<string, string | null>();
    const out: PageItem[] = [];
    for (const [k, c] of items.entries()) {
      if (!places.has(c.venue)) places.set(c.venue, await placeCalled(tx, c.venue));
      const [r] = await tx.query(
        `insert into page_items (id, section_id, title, detail, url, price_text, image_path, image_url, item_date, start_time, end_time, venue, activity_id, side, result, position, created_at, updated_at)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$17) returning *`,
        [newId("pit"), sectionId, c.title, c.detail, c.url, c.price_text, image ?? null, image ? publicUrl(image) : null, c.item_date, c.start_time, c.end_time, c.venue, places.get(c.venue), c.side, c.result, last + 1 + k, now()],
      );
      out.push(toItem(r));
    }
    return out;
  }));
}

export async function updateItem(userId: string, itemId: string, input: ItemInput & { move?: unknown }): Promise<PageItem> {
  const d = await db();
  const [before] = await guard(() => d.query("select i.*, s.kind from page_items i join page_sections s on s.id = i.section_id where i.id = $1 and s.user_id = $2", [itemId, userId]));
  if (!before) throw new AppError(404, "Item not found.");
  const section = await mySection(d, userId, before.section_id);
  if (typeof input.move === "number" && input.move) {
    await d.transaction((tx) => move(tx, "page_items", "section_id", before.section_id, itemId, input.move as number));
    return toItem(before);
  }
  const was = toItem(before);
  const c = cleanItem(section.kind, { ...was, priceText: was.priceText, ...input });
  await checkWords(userId, wordsOf(c));
  const image = await cleanImage(userId, input.imagePath);
  // An item a curator hid stays hidden, whatever its owner changes.
  const status = was.status === "hidden" ? "hidden" : typeof input.cancelled === "boolean" ? (input.cancelled ? "cancelled" : "published") : was.status;
  const path = image === undefined ? before.image_path : image;
  const [row] = await d.query(
    `update page_items set title=$2, detail=$3, url=$4, price_text=$5, image_path=$6, image_url=$7, item_date=$8, start_time=$9, end_time=$10, venue=$11, activity_id=$12, side=$13, result=$14,
            status = case when status = 'hidden' then status else $15 end, updated_at=$16 where id = $1 returning *`,
    [itemId, c.title, c.detail, c.url, c.price_text, path, path ? publicUrl(path) : null, c.item_date, c.start_time, c.end_time, c.venue, await placeCalled(d, c.venue), c.side, c.result, status, now()],
  );
  if (before.image_path && before.image_path !== path) await removeObject(before.image_path);
  const is = toItem(row);
  if (section.status === "published") await tellAboutChange(section, was, is);
  return is;
}

export async function removeItem(userId: string, itemId: string) {
  const path = await guard(async () => (await db()).transaction(async (tx) => {
    const [i] = await tx.query("select i.*, s.user_id from page_items i join page_sections s on s.id = i.section_id where i.id = $1 and s.user_id = $2 for update of i", [itemId, userId]);
    if (!i) throw new AppError(404, "Item not found.");
    const d = day(i.item_date);
    // People with plans need to hear it's off, so it's cancelled first and can be removed once it's past.
    if (d && d >= cityToday() && i.status === "published" && (await tx.query("select 1 from group_plans where page_item_id = $1 limit 1", [itemId])).length) {
      throw new AppError(400, "People have made plans for this. Mark it as cancelled instead, so they hear about it.");
    }
    await tx.query("delete from page_items where id = $1", [itemId]);
    return i.image_path as string | null;
  }));
  if (path) await removeObject(path);
}

// ---------- telling people ----------

/** What to say when a date moves, changes place, is called off or is back on. Null when nothing that matters changed. */
export function changeLine(was: PageItem, is: PageItem): string | null {
  if (was.status === "hidden" || is.status === "hidden") return null;
  if (was.status !== is.status) return is.status === "cancelled" ? "It's been cancelled." : `It's back on: ${whenLabel(is)}.`;
  if (is.status === "cancelled") return null;
  if (was.date !== is.date) return `Moved from ${dayLabel(was.date!)} to ${whenLabel(is)}.`;
  if (was.startTime !== is.startTime) return is.startTime ? `New time: ${whenLabel(is)}.` : "The time is to be decided.";
  if (was.venue && is.venue && was.venue.toLowerCase() !== is.venue.toLowerCase()) return `New place: ${is.venue}.`;
  return null;
}

async function tellAboutChange(section: Row, was: PageItem, is: PageItem) {
  const today = cityToday();
  if (!KIND_INFO[section.kind as SectionKind].dated || !was.date || (was.date < today && is.date! < today)) return;
  const line = changeLine(was, is);
  if (!line) return;
  await afterResponse(async () => {
    const d = await db();
    // Someone with a plan always hears. Followers hear about the next two weeks; later dates just change on the schedule.
    const soon = [was.date!, is.date!].some((x) => x >= today && x <= addDays(today, 14));
    const people = await d.query(
      `select user_id, max(plan_id) as plan_id from (
         select m.user_id, g.id as plan_id from group_plans g join plan_members m on m.plan_id = g.id and m.status <> 'out' where g.page_item_id = $1
         union all select f.user_id, null from page_section_follows f where f.section_id = $2 and $3) x
        where user_id <> $4 and ${notBlockedSql("x.user_id", "$4")} group by user_id limit 3000`,
      [is.id, is.sectionId, soon, section.user_id],
    );
    const stateKey = [is.status, is.date, is.startTime ?? "", is.venue.toLowerCase()].join("|").slice(0, 160);
    for (const p of people) {
      await notify(p.user_id, {
        kind: "schedule_change", title: `${is.status === "cancelled" ? "Cancelled" : "Changed"}: ${section.owner_name}, ${is.title}`,
        body: `${line}${p.plan_id && is.status !== "cancelled" ? " Your plan with friends still has the old details." : ""}`,
        url: p.plan_id ? `/plan/${p.plan_id}` : itemPath({ username: section.username }, is.id), dedupe: `sched:${is.id}:${stateKey}`,
      });
    }
  });
}

/** Follow or unfollow a schedule or events section. */
export async function followSection(userId: string, sectionId: string, follow: boolean): Promise<{ following: boolean; followers: number }> {
  return guard(async () => {
    const d = await db();
    if (follow) {
      const s = await pageSection(sectionId, userId);
      if (!s || !KIND_INFO[s.section.kind].dated) throw new AppError(404, "That schedule isn't available.");
      await d.query("insert into page_section_follows (section_id, user_id, created_at) values ($1,$2,$3) on conflict do nothing", [sectionId, userId, now()]);
    } else await d.query("delete from page_section_follows where section_id = $1 and user_id = $2", [sectionId, userId]);
    const [{ n }] = await d.query("select count(*)::int as n from page_section_follows where section_id = $1", [sectionId]);
    return { following: follow, followers: n };
  });
}

/** For reminders: what's on these dates on schedules someone follows, leaving out anything they already have a plan for. */
export async function followedDates(userId: string, dates: string[]): Promise<{ id: string; date: string; title: string; url: string; body: string }[]> {
  return guard(async () => {
    const rows = await (await db()).query(
      `select i.*, ${OWNER_COLS} from page_section_follows f join page_sections s on s.id = f.section_id and s.status = 'published'
         join page_items i on i.section_id = s.id and i.status = 'published' join users u on u.id = s.user_id
        where f.user_id = $1 and i.item_date = any($2::date[]) and ${OPEN_PAGE}
          and not exists (select 1 from group_plans g join plan_members m on m.plan_id = g.id and m.user_id = $1 and m.status in ('in','maybe') where g.page_item_id = i.id)
        order by i.item_date, i.start_time nulls last limit 20`,
      [userId, dates],
    );
    return rows.map((r) => {
      const i = toItem(r);
      const o = ownerOf(r);
      return { id: i.id, date: i.date!, title: `${o.name}, ${i.title}`, url: itemPath(o, i.id), body: `${[whenLabel({ startTime: i.startTime, endTime: i.endTime }), i.venue].filter(Boolean).join(", ")}${i.startTime || i.venue ? "." : ""}` };
    });
  }, []);
}

// ---------- curators ----------

/** Take an item down, or put it back. The business is told. */
export async function adminHideItem(adminId: string, itemId: string, hide: boolean) {
  const d = await db();
  const [a] = await d.query("select role from users where id = $1", [adminId]);
  if (a?.role !== "admin") throw new AppError(403, "Admins only.");
  const [r] = await guard(() => d.query(
    `update page_items i set status = case when $2 then 'hidden' else 'published' end, updated_at = $3 from page_sections s
      where i.id = $1 and s.id = i.section_id and ($2 or i.status = 'hidden') returning i.title, s.user_id`,
    [itemId, hide, now()],
  ));
  if (!r) throw new AppError(404, "Item not found.");
  if (hide) await notify(r.user_id, { kind: "post_hidden", title: `We took down "${r.title}" from your page`, body: "It doesn't follow our guidelines. If you think this is a mistake, tell us on the contact page.", url: "/contact?about=appeal", dedupe: `item-hidden:${itemId}:${now().slice(0, 10)}` });
}

/** For "Download my data". */
export async function exportPages(userId: string) {
  const d = await db();
  return {
    pageSections: await guard(() => d.query("select id, kind, title, created_at from page_sections where user_id = $1", [userId]), []),
    pageItems: await guard(() => d.query("select i.section_id, i.title, i.detail, i.url, i.price_text, i.image_url, i.item_date, i.start_time, i.end_time, i.venue, i.side, i.result, i.status from page_items i join page_sections s on s.id = i.section_id where s.user_id = $1", [userId]), []),
    schedulesFollowed: await guard(() => d.query("select u.username, s.title, f.created_at from page_section_follows f join page_sections s on s.id = f.section_id join users u on u.id = s.user_id where f.user_id = $1", [userId]), []),
  };
}
