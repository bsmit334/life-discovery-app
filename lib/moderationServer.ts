// What happens around the word check: refusing abuse, remembering who tried, and pausing repeat offenders.
import { db, newId } from "./db";
import { AppError } from "./errors";
import { BLOCK_MESSAGE, checkText, type Verdict } from "./moderation";

const PAUSE_AFTER = 3; // refused comments in a week
const PAUSE_HOURS = 24;

/**
 * Check text someone is about to publish. Abuse is refused, and kept for 90 days so curators can see a
 * pattern. Call it outside a transaction, or the record would be lost when the refusal undoes it.
 */
export async function screenText(userId: string, place: "comment" | "caption" | "story" | "review" | "event note" | "profile", text: string): Promise<Exclude<Verdict, { action: "block" }>> {
  const v = checkText(text);
  if (v.action !== "block") return v;
  const d = await db();
  await d.query("insert into moderation_strikes (id, user_id, place, reason, text) values ($1,$2,$3,$4,$5)", [newId("stk"), userId, place, v.reason, text.slice(0, 1000)]);
  const [{ n }] = await d.query("select count(*)::int as n from moderation_strikes where user_id = $1 and created_at > now() - interval '7 days'", [userId]);
  if (n >= PAUSE_AFTER) {
    await d.query("update users set comments_paused_until = now() + $2 * interval '1 hour' where id = $1", [userId, PAUSE_HOURS]);
    throw new AppError(403, `${BLOCK_MESSAGE[v.reason]} Because this has happened a few times, you can't comment for the next ${PAUSE_HOURS} hours.`);
  }
  throw new AppError(400, BLOCK_MESSAGE[v.reason]);
}

/** Real surnames that are also on the "might be a slur" list. Only skipped in a name, after a first name. */
const SURNAMES = /(?<=\S\s+)(?:dykes?|coons?)\b/gi;

/**
 * Words on a profile. They show right away with nowhere to wait for a curator, so anything doubtful is refused
 * with a chance to reword. Phone numbers and links are fine here: businesses need them. Someone who sounds like
 * they're struggling isn't refused either. Pass null at sign-up, before there's an account to record against.
 */
export async function screenProfileText(userId: string | null, field: "name" | "username" | "bio" | "pronouns" | "highlight name" | "section name", raw: string) {
  const text = field === "username" ? raw.replace(/[._]+/g, " ") : field === "name" ? raw.replace(SURNAMES, "") : raw;
  const v = userId ? await screenText(userId, "profile", text) : checkText(text);
  if (v.action === "block") throw new AppError(400, BLOCK_MESSAGE[v.reason]);
  if (v.action === "hold" && ["slur", "insult", "sensitive", "spam"].includes(v.reason)) {
    throw new AppError(400, `Please reword your ${field}. Some of those words aren't allowed on profiles. If we got it wrong, tell us from the Contact page.`);
  }
}

/** Refuse if this person's commenting is paused. */
export async function requireCanComment(userId: string) {
  const [u] = await (await db()).query("select comments_paused_until > now() as paused from users where id = $1", [userId]);
  if (u?.paused) throw new AppError(403, "Your commenting is paused for a day because of comments that broke the rules. You can still read and save things.");
}

/** Refused text is only kept for 90 days. Runs with the daily refresh. */
export async function clearOldStrikes() {
  await (await db()).query("delete from moderation_strikes where created_at < now() - interval '90 days'").catch(() => {});
}
