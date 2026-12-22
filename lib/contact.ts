// The public contact form: takedown requests, privacy requests, corrections, safety concerns and appeals.
// Anyone can use it, signed in or not. Requests wait in Admin, and are also emailed when CONTACT_EMAIL is set.
// Online the table arrives with supabase/025_safety.sql.
import { db, newId, now } from "./db";
import { AppError, missingTable } from "./errors";
import { appUrl, sendEmail } from "./email";
import { isContactKind, type ContactKind } from "./contactKinds";

const KEEP_CLOSED = "2 years";

export interface ContactRequest { id: string; kind: ContactKind; name: string; email: string; link: string; message: string; username?: string; createdAt: string }

const clean = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

export async function sendContact(input: Record<string, unknown>, userId: string | null): Promise<{ ref: string }> {
  if (!isContactKind(input.kind)) throw new AppError(400, "Pick what this is about.");
  const email = clean(input.email, 200);
  const name = clean(input.name, 120);
  const link = clean(input.link, 500);
  const message = clean(input.message, 4000);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AppError(400, "Enter an email we can reply to.");
  if (message.length < 10) throw new AppError(400, "Tell us a little more, so we can act on it.");
  const goodFaith = input.goodFaith === true;
  if (input.kind === "copyright") {
    if (!name) throw new AppError(400, "Add your full name for a copyright request.");
    if (!link) throw new AppError(400, "Add the link to the page on Lively where it appears.");
    if (!goodFaith) throw new AppError(400, "Please confirm that you own the work, or act for the owner.");
  }
  const id = newId("req");
  try {
    await (await db()).query(
      "insert into contact_requests (id, user_id, kind, name, email, link, message, good_faith, created_at) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)",
      [id, userId, input.kind, name, email, link, message, goodFaith, now()],
    );
  } catch (e) {
    if (!missingTable(e)) throw e;
    const to = process.env.CONTACT_EMAIL;
    throw new AppError(503, to ? `This form isn't switched on yet. Please email ${to}.` : "This form isn't switched on yet. Please try again soon.");
  }
  const ref = id.slice(-6).toUpperCase();
  if (process.env.CONTACT_EMAIL) {
    await sendEmail({ to: process.env.CONTACT_EMAIL, subject: `Lively ${input.kind} request (${ref})`, text: `${message}\n\nFrom: ${name || "(no name)"}, ${email}\n${link ? `About: ${link}\n` : ""}\nAnswer it in Admin: ${appUrl("/admin")}` });
  }
  return { ref };
}

async function requireAdmin(userId: string) {
  const [r] = await (await db()).query("select role from users where id = $1", [userId]);
  if (r?.role !== "admin") throw new AppError(403, "Admins only.");
}

/** Open requests, oldest first: they've waited longest. */
export async function adminContacts(adminId: string): Promise<ContactRequest[]> {
  await requireAdmin(adminId);
  try {
    const d = await db();
    await d.query(`delete from contact_requests where status = 'done' and resolved_at < now() - interval '${KEEP_CLOSED}'`);
    const rows = await d.query("select c.*, u.username from contact_requests c left join users u on u.id = c.user_id where c.status = 'open' order by c.created_at limit 200");
    return rows.map((r) => ({ id: r.id, kind: r.kind, name: r.name, email: r.email, link: r.link, message: r.message, username: r.username ?? undefined, createdAt: new Date(r.created_at).toISOString() }));
  } catch (e) {
    if (missingTable(e)) return [];
    throw e;
  }
}

/** Close a request with a short note of what was done, kept as a record. */
export async function adminCloseContact(adminId: string, id: string, resolution: string) {
  await requireAdmin(adminId);
  await (await db()).query("update contact_requests set status = 'done', resolution = $2, resolved_at = now() where id = $1", [id, clean(resolution, 1000)]);
}
