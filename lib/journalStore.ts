// The pages of your journals (see lib/journalKinds.ts). A journal is a piece on a Life Board; its pages are
// in their own table and only ever read by the person who wrote them: not by friends editing the board, not by
// visitors, and never by recommendations or activity records. Photos use the private album storage, filed under
// the page they're on. Online the table arrives with supabase/051_journals.sql; until then journals stay hidden.
import { db, newId } from "./db";
import { cityToday } from "./dates";
import { AppError, missingTable, notSwitchedOn } from "./errors";
import { addPhoto, deletePhoto, pagePhotos } from "./boardPhotos";
import { MAX_ANSWER, MAX_PAGE_PHOTOS, MAX_QUESTIONS, MAX_TEXT, MOODS, cleanMarks, isBlank, isDay, pageDay, type Answer, type Every, type GoalMark, type GoalWeek, type JournalPage, type JournalPeek, type PageLine } from "./journalKinds";

const parse = (v: unknown) => (typeof v === "string" ? JSON.parse(v) : v) as { text?: string; mood?: number | null; answers?: Answer[]; goals?: GoalMark[] };
const COLS = "e.id, e.every, to_char(e.day, 'YYYY-MM-DD') as day, e.data, e.updated_at";
const place = (entryId: string) => `jr:${entryId}`;
const stamp = (v: unknown) => new Date(v as string).toISOString();

async function mine(userId: string, journalId: string) {
  const [row] = await (await db()).query("select id from board_blocks where id = $1 and user_id = $2 and kind = 'journal'", [String(journalId), userId]);
  if (!row) throw new AppError(404, "That journal isn't here any more.");
}
function which(every: unknown, day: unknown): { every: Every; day: string } {
  if ((every !== "day" && every !== "week") || !isDay(day)) throw new AppError(400, "Pick a day.");
  if (day > cityToday()) throw new AppError(400, "That page is for a day that hasn't come yet.");
  return { every, day: pageDay(every, day) };
}
const guarded = async <T>(fn: () => Promise<T>): Promise<T> => fn().catch((e) => { throw missingTable(e) ? notSwitchedOn() : e; });
const rowOf = async (journalId: string, every: Every, day: string) => (await (await db()).query(`select ${COLS} from journal_entries e where e.journal_id = $1 and e.every = $2 and e.day = $3`, [journalId, every, day]))[0];
async function toPage(userId: string, r: Record<string, any>): Promise<JournalPage> {
  const d = parse(r.data);
  return { every: r.every, day: r.day, text: d.text ?? "", mood: d.mood ?? null, answers: d.answers ?? [], goals: d.goals ?? [], photos: await pagePhotos(userId, place(r.id)), updatedAt: stamp(r.updated_at) };
}
const blank = (every: Every, day: string): JournalPage => ({ every, day, text: "", mood: null, answers: [], goals: [], photos: [], updatedAt: null });

export const readPage = (userId: string, journalId: string, every: unknown, day: unknown) => guarded(async () => {
  const at = which(every, day);
  await mine(userId, journalId);
  const row = await rowOf(journalId, at.every, at.day);
  return row ? toPage(userId, row) : blank(at.every, at.day);
});

/** Every page you've written in it, newest first, with its first words. */
export const listPages = (userId: string, journalId: string): Promise<{ pages: PageLine[] }> => guarded(async () => {
  await mine(userId, journalId);
  const rows = await (await db()).query(
    `select ${COLS}, (select count(*)::int from board_photos p where p.user_id = $2 and p.section = 'jr:' || e.id) as photos
       from journal_entries e where e.journal_id = $1 order by e.day desc, e.every limit 4000`, [journalId, userId]);
  return { pages: rows.map((r) => {
    const d = parse(r.data);
    const words = [d.text ?? "", ...(d.answers ?? []).map((a) => a.text)].find((t) => t.trim()) ?? "";
    const flat = words.replace(/\s+/g, " ").trim(), peek = flat.length > 140 ? `${flat.slice(0, 140).replace(/\s+\S*$/, "")}...` : flat;
    return { every: r.every, day: r.day, mood: d.mood ?? null, peek, photos: r.photos, goals: d.goals?.length ?? 0 };
  }) };
});

/** What's been marked for each goal, added up by week. */
export const goalLog = (userId: string, journalId: string): Promise<{ weeks: GoalWeek[] }> => guarded(async () => {
  await mine(userId, journalId);
  const rows = await (await db()).query(
    `select g->>'id' as id, to_char(date_trunc('week', e.day::timestamp), 'YYYY-MM-DD') as week, sum((g->>'value')::numeric)::float as value
       from journal_entries e cross join lateral jsonb_array_elements(coalesce(e.data->'goals', '[]'::jsonb)) g where e.journal_id = $1 group by 1, 2 order by 2`, [journalId]);
  return { weeks: rows.map((r) => ({ id: r.id, week: r.week, value: Number(r.value) })) };
});

function cleanPage(input: Record<string, unknown>) {
  const words = (v: unknown, max: number) => {
    const t = typeof v === "string" ? v.replace(/\r\n?/g, "\n").replace(/\u0000/g, "") : "";
    // Never cut someone's writing short without saying so.
    if (t.length > max) throw new AppError(400, `That's too long for one page. Keep it under ${max.toLocaleString("en")} letters.`);
    return t;
  };
  const seen = new Set<string>();
  const answers = (Array.isArray(input.answers) ? input.answers : []).flatMap((x): Answer[] => {
    const a = (x && typeof x === "object" ? x : {}) as Record<string, unknown>, text = words(a.text, MAX_ANSWER);
    if (!text.trim() || typeof a.id !== "string" || !/^[A-Za-z0-9_-]{1,40}$/.test(a.id) || seen.has(a.id)) return [];
    seen.add(a.id);
    return [{ id: a.id, q: words(a.q, 120).replace(/\s+/g, " ").trim(), text }];
  });
  // Answers to questions you've since taken off the journal are kept too, so there can be more than it asks now.
  if (answers.length > MAX_QUESTIONS * 5) throw new AppError(400, "That's too many answers for one page.");
  return { text: words(input.text, MAX_TEXT), mood: MOODS.some((m) => m.id === input.mood) ? (input.mood as number) : null, answers, goals: cleanMarks(input.goals) };
}

/**
 * Save a page. base is the updatedAt your words were typed on top of, so a page open on two devices can't quietly
 * lose what was written on the other one: then the newer page comes back as `conflict` and nothing is saved.
 */
export const savePage = (userId: string, journalId: string, input: Record<string, unknown>): Promise<{ page: JournalPage } | { conflict: JournalPage }> => guarded(async () => {
  const at = which(input.every, input.day), clean = cleanPage(input), d = await db();
  await mine(userId, journalId);
  const row = await rowOf(journalId, at.every, at.day);
  if (!row) {
    if (isBlank(clean)) return { page: blank(at.every, at.day) };
    const t = new Date().toISOString();
    const [made] = await d.query(
      `insert into journal_entries as e (id, journal_id, user_id, every, day, data, created_at, updated_at) values ($1,$2,$3,$4,$5,$6::jsonb,$7,$7)
       on conflict (journal_id, every, day) do nothing returning ${COLS}`, [newId("je"), journalId, userId, at.every, at.day, JSON.stringify(clean), t]);
    return made ? { page: await toPage(userId, made) } : { conflict: await toPage(userId, (await rowOf(journalId, at.every, at.day))!) };
  }
  if (input.force !== true && input.base !== stamp(row.updated_at)) return { conflict: await toPage(userId, row) };
  if (isBlank(clean) && !(await pagePhotos(userId, place(row.id))).length) {
    await d.query("delete from journal_entries where id = $1", [row.id]);
    return { page: blank(at.every, at.day) };
  }
  const t = new Date(Math.max(Date.now(), new Date(row.updated_at).getTime() + 1)).toISOString();
  const [saved] = await d.query(`update journal_entries e set data = $2::jsonb, updated_at = $3 where e.id = $1 and e.updated_at = $4 returning ${COLS}`, [row.id, JSON.stringify(clean), t, stamp(row.updated_at)]);
  return saved ? { page: await toPage(userId, saved) } : { conflict: await readPage(userId, journalId, at.every, at.day) };
});

export const addPagePhoto = (userId: string, journalId: string, every: unknown, day: unknown, photo: Pick<Parameters<typeof addPhoto>[1], "full" | "small" | "w" | "h" | "takenOn">): Promise<{ page: JournalPage }> => guarded(async () => {
  const at = which(every, day), d = await db();
  await mine(userId, journalId);
  const id = newId("je");
  const [made] = await d.query(
    `insert into journal_entries (id, journal_id, user_id, every, day, data, created_at, updated_at) values ($1,$2,$3,$4,$5,'{}'::jsonb,$6,$6)
     on conflict (journal_id, every, day) do nothing returning id`, [id, journalId, userId, at.every, at.day, new Date().toISOString()]);
  const row = (await rowOf(journalId, at.every, at.day))!;
  try {
    if ((await pagePhotos(userId, place(row.id))).length >= MAX_PAGE_PHOTOS) throw new AppError(400, `A page holds up to ${MAX_PAGE_PHOTOS} photos.`);
    await addPhoto(userId, { ...photo, filed: place(row.id) });
  } catch (e) {
    if (made) await d.query("delete from journal_entries where id = $1 and data = '{}'::jsonb", [id]);
    throw e;
  }
  return { page: await toPage(userId, row) };
});

async function clearPhotos(userId: string, entryIds: string[]) {
  for (const id of entryIds) for (const p of await pagePhotos(userId, place(id))) await deletePhoto(userId, p.id);
}
export const deletePage = (userId: string, journalId: string, every: unknown, day: unknown) => guarded(async () => {
  const at = which(every, day);
  await mine(userId, journalId);
  const row = await rowOf(journalId, at.every, at.day);
  if (row) {
    await clearPhotos(userId, [row.id]);
    await (await db()).query("delete from journal_entries where id = $1", [row.id]);
  }
  return { ok: true as const };
});
/** Before a journal itself is deleted: its photos. The pages go with it. */
export const clearJournal = (userId: string, journalId: string) => guarded(async () => {
  await mine(userId, journalId);
  await clearPhotos(userId, (await (await db()).query("select id from journal_entries where journal_id = $1", [journalId])).map((r) => r.id));
});

/** What each of your journals shows on the board. available is false until the table exists. */
export async function journalPeeks(userId: string): Promise<{ available: boolean; peeks: Record<string, JournalPeek> }> {
  try {
    const d = await db();
    const rows = await d.query(
      `select * from (select e.journal_id, e.every, to_char(e.day, 'YYYY-MM-DD') as day, e.data->>'mood' as mood, e.data->'goals' as goals, count(*) over (partition by e.journal_id)::int as n,
         row_number() over (partition by e.journal_id order by e.day desc) as k from journal_entries e where e.user_id = $1) x where k <= 14 order by k`, [userId]);
    const pics = rows.length ? await d.query("select distinct on (e.journal_id) e.journal_id, p.id from board_photos p join journal_entries e on p.section = 'jr:' || e.id where p.user_id = $1 and e.user_id = $1 order by e.journal_id, e.day desc, p.created_at desc", [userId]) : [];
    const peeks: Record<string, JournalPeek> = {};
    for (const r of rows) (peeks[r.journal_id] ??= { count: r.n, recent: [], photo: pics.find((p) => p.journal_id === r.journal_id)?.id ?? null }).recent.push({ every: r.every, day: r.day, mood: r.mood ? Number(r.mood) : null, goals: ((r.goals ?? []) as GoalMark[]).map((g) => g.id) });
    return { available: true, peeks };
  } catch (e) {
    if (missingTable(e)) return { available: false, peeks: {} };
    throw e;
  }
}

export async function exportJournals(userId: string) {
  try {
    return (await (await db()).query(`select ${COLS}, b.data->>'title' as journal from journal_entries e join board_blocks b on b.id = e.journal_id where e.user_id = $1 order by e.day`, [userId]))
      .map((r) => ({ journal: r.journal, every: r.every, day: r.day, ...parse(r.data), updatedAt: r.updated_at }));
  } catch (e) {
    if (missingTable(e)) return [];
    throw e;
  }
}
