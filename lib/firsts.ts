// "My first ___" cards: a small celebration after someone tries something new, which they can share.
// A card only exists once its owner chooses to share it, and anyone with the link can see it, so it
// holds just the label, the date and (only if they tick the box) their first name. Owners can delete it.
import { db, newId, now } from "./db";
import { AppError, missingTable, notSwitchedOn } from "./errors";
import { localDate } from "./notifications";
export { defaultLabel } from "./firstLabel";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export interface FirstCard { id: string; label: string; name?: string; triedOn: string; activityId?: string; activityTitle?: string; isMine?: boolean }

export function cleanLabel(v: unknown): string {
  return (typeof v === "string" ? v : "").replace(/^\s*my first\s+/i, "").replace(/[\u0000-\u001f]/g, "").replace(/\s+/g, " ").trim().slice(0, 60);
}

export async function createFirstCard(userId: string, input: { label?: string; activityId?: string; triedOn?: string; showName?: boolean }): Promise<FirstCard> {
  const label = cleanLabel(input.label);
  if (!label) throw new AppError(400, "Fill in the blank: My first ...");
  const triedOn = typeof input.triedOn === "string" && DATE.test(input.triedOn) ? input.triedOn : localDate();
  try {
    const d = await db();
    let activityId: string | null = null;
    if (input.activityId) {
      const [a] = await d.query("select id from activities where id = $1 and status = 'published'", [input.activityId]);
      activityId = a?.id ?? null;
    }
    const id = newId("fst").replace("fst_", "");
    await d.query("insert into first_cards (id, user_id, activity_id, label, show_name, tried_on, created_at) values ($1,$2,$3,$4,$5,$6,$7)", [
      id, userId, activityId, label, !!input.showName, triedOn, now(),
    ]);
    return (await getFirstCard(id, userId))!;
  } catch (e) {
    if (missingTable(e)) throw notSwitchedOn();
    throw e;
  }
}

/** Public: anyone with the link. Returns only what the card shows. */
export async function getFirstCard(id: string, viewerId?: string): Promise<FirstCard | null> {
  if (!/^[a-f0-9]{16}$/.test(id)) return null;
  try {
    const [r] = await (await db()).query(
      `select f.*, u.name, a.title as activity_title from first_cards f join users u on u.id = f.user_id
         left join activities a on a.id = f.activity_id and a.status = 'published' where f.id = $1`,
      [id],
    );
    if (!r) return null;
    return {
      id: r.id, label: r.label, name: r.show_name ? String(r.name).split(/\s+/)[0] : undefined,
      triedOn: r.tried_on instanceof Date ? r.tried_on.toISOString().slice(0, 10) : String(r.tried_on).slice(0, 10),
      activityId: r.activity_title ? r.activity_id : undefined, activityTitle: r.activity_title ?? undefined, isMine: !!viewerId && viewerId === r.user_id,
    };
  } catch (e) {
    if (missingTable(e)) return null;
    throw e;
  }
}

export async function deleteFirstCard(userId: string, id: string) {
  try {
    await (await db()).query("delete from first_cards where id = $1 and user_id = $2", [id, userId]);
  } catch (e) {
    if (!missingTable(e)) throw e;
  }
}

export async function myFirstCards(userId: string): Promise<FirstCard[]> {
  try {
    const rows = await (await db()).query("select id from first_cards where user_id = $1 order by created_at desc limit 100", [userId]);
    return (await Promise.all(rows.map((r) => getFirstCard(r.id, userId)))).filter(Boolean) as FirstCard[];
  } catch (e) {
    if (missingTable(e)) return [];
    throw e;
  }
}
