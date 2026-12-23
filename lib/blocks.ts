// Blocking and reporting accounts. Blocking is two-way invisible: neither of you sees the other's
// profile, posts in Reels, plans, Life Board or activity, and any follows between you are removed.
import { hiddenDemo } from "./demo";
import { db, newId, now } from "./db";
import { AppError, missingTable, notSwitchedOn } from "./errors";
import { REPORT_KINDS } from "./reportKinds";
import { toProfile } from "./repo";
import type { Profile } from "./types";

async function guard<T>(fn: () => Promise<T>, fallback?: T): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (missingTable(e)) {
      if (fallback !== undefined) return fallback;
      throw notSwitchedOn();
    }
    throw e;
  }
}

export async function blockState(viewerId: string, otherId: string): Promise<{ byMe: boolean; byThem: boolean }> {
  if (hiddenDemo(otherId)) return { byMe: false, byThem: true }; // simply not there
  return guard(async () => {
    const rows = await (await db()).query(
      "select blocker_id from user_blocks where (blocker_id = $1 and blocked_id = $2) or (blocker_id = $2 and blocked_id = $1)",
      [viewerId, otherId],
    );
    return { byMe: rows.some((r) => r.blocker_id === viewerId), byThem: rows.some((r) => r.blocker_id === otherId) };
  }, { byMe: false, byThem: false });
}

export async function isBlockedEitherWay(a: string, b: string) {
  const s = await blockState(a, b);
  return s.byMe || s.byThem;
}

async function userIdOf(username: string): Promise<string> {
  const [u] = await (await db()).query("select id from users where username = $1", [username.toLowerCase().replace(/^@/, "")]);
  if (!u) throw new AppError(404, "Account not found.");
  return u.id;
}

export async function setBlock(userId: string, username: string, block: boolean) {
  const other = await userIdOf(username);
  if (other === userId) throw new AppError(400, "You can't block yourself.");
  await guard(async () => {
    const d = await db();
    if (block) {
      await d.transaction(async (tx) => {
        await tx.query("insert into user_blocks (blocker_id, blocked_id) values ($1,$2) on conflict do nothing", [userId, other]);
        await tx.query("delete from follows where (follower_id = $1 and followee_id = $2) or (follower_id = $2 and followee_id = $1)", [userId, other]);
      });
      await leaveSharedBoards(userId, other);
      await (await import("./tripStore")).leaveTripsOf(userId, other);
    } else await d.query("delete from user_blocks where blocker_id = $1 and blocked_id = $2", [userId, other]);
  });
  return { blocked: block };
}

/** Neither stays on a board the other made. What each of them added goes back to them. */
async function leaveSharedBoards(a: string, b: string) {
  try {
    const rows = await (await db()).query(
      "select m.board_id, m.user_id from life_board_members m join life_boards lb on lb.id = m.board_id where (lb.user_id = $1 and m.user_id = $2) or (lb.user_id = $2 and m.user_id = $1)", [a, b]);
    const { removeEditor } = await import("./boards");
    for (const r of rows) await removeEditor(r.user_id, r.board_id, r.user_id);
  } catch (e) {
    if (!missingTable(e)) throw e;
  }
}

export async function listBlocked(userId: string): Promise<Profile[]> {
  return guard(async () => (await (await db()).query(
    "select u.* from user_blocks b join users u on u.id = b.blocked_id where b.blocker_id = $1 order by b.created_at desc", [userId],
  )).map(toProfile), []);
}

export async function reportUser(userId: string, username: string, input: { kind?: unknown; reason?: unknown }) {
  const other = await userIdOf(username);
  if (other === userId) throw new AppError(400, "You can't report yourself.");
  const kind = typeof input.kind === "string" && input.kind in REPORT_KINDS ? input.kind : "other";
  const reason = typeof input.reason === "string" ? input.reason.trim().slice(0, 1000) : "";
  await guard(async () => (await db()).query(
    "insert into user_reports (id, reporter_id, user_id, kind, reason, created_at) values ($1,$2,$3,$4,$5,$6)",
    [newId("urp"), userId, other, kind, reason, now()],
  ));
  return { ok: true };
}

async function requireAdmin(adminId: string) {
  const [r] = await (await db()).query("select role from users where id = $1", [adminId]);
  if (r?.role !== "admin") throw new AppError(403, "Admins only.");
}

export async function adminUserReports(adminId: string) {
  await requireAdmin(adminId);
  return guard(async () => (await (await db()).query(
    `select r.id, r.kind, r.reason, r.created_at, u.username, u.name, rp.username as reporter
       from user_reports r join users u on u.id = r.user_id join users rp on rp.id = r.reporter_id
      where r.status = 'open' order by r.created_at desc limit 100`,
  )).map((r) => ({ id: r.id as string, kind: r.kind as string, reason: r.reason as string, username: r.username as string, name: r.name as string, reporter: r.reporter as string })), []);
}

/**
 * Suspend an account: signed out everywhere, can't sign back in, and everything it posted is hidden.
 * Lifting it lets them sign in again; hidden posts stay hidden until a curator shows them.
 */
export async function adminSuspend(adminId: string, username: string, suspend: boolean) {
  await requireAdmin(adminId);
  const id = await userIdOf(username);
  await guard(async () => (await db()).transaction(async (tx) => {
    const [u] = await tx.query("select role from users where id = $1", [id]);
    if (u?.role === "admin") throw new AppError(400, "Admin accounts can't be suspended.");
    await tx.query("update users set suspended_at = $2 where id = $1", [id, suspend ? now() : null]);
    if (!suspend) return;
    await tx.query("delete from sessions where user_id = $1", [id]);
    await tx.query("update posts set status = 'hidden' where user_id = $1", [id]);
    await tx.query("update post_comments set status = 'hidden' where user_id = $1", [id]);
    await tx.query("update activity_ratings set status = 'hidden' where user_id = $1", [id]);
    await tx.query("update activities set status = 'hidden' where submitted_by = $1 and business_id is null", [id]);
    await tx.query("update city_events set status = 'hidden' where submitted_by = $1", [id]);
    await tx.query("update city_event_notes set status = 'hidden' where user_id = $1", [id]);
    await tx.query("update stories set expires_at = now() where user_id = $1 and expires_at > now()", [id]);
    await tx.query("update share_links set active = false where user_id = $1", [id]);
    await tx.query("delete from night_plans where user_id = $1", [id]);
    // Out of every shared album and board made together. The photos themselves stay with the account.
    if ((await tx.query("select to_regclass('board_photos') as t"))[0]?.t) await tx.query("update board_photos set board_id = null, shared = false where user_id = $1 and shared", [id]);
    await tx.query("update comment_reports set status = 'resolved' where author_id = $1", [id]);
    await tx.query("update user_reports set status = 'resolved' where user_id = $1", [id]);
  }));
  return { suspended: suspend };
}

export async function adminSuspended(adminId: string): Promise<{ username: string; name: string }[]> {
  await requireAdmin(adminId);
  return (await (await db()).query("select username, name from users where suspended_at is not null order by suspended_at desc").catch(() => []))
    .map((r) => ({ username: r.username as string, name: r.name as string }));
}

export async function adminResolveUserReport(adminId: string, reportId: string) {
  await requireAdmin(adminId);
  await guard(async () => (await db()).query("update user_reports set status = 'resolved' where id = $1", [reportId]));
}
