// The sample accounts Lively started with (made-up people, shops and posts, seeded in lib/seed.ts). Lively only
// shows real people and businesses, so they're hidden everywhere: lists, search, counts, suggestions and direct
// links. Nothing is deleted. To bring them back, set SHOW_DEMO_ACCOUNTS to 1 in Vercel and redeploy.
export const SHOW_DEMO = process.env.SHOW_DEMO_ACCOUNTS === "1";

/** Every sample account's id starts like this, and no real one does. */
const PREFIX = "usr_demo_";

export const hiddenDemo = (userId: string | null | undefined) => !SHOW_DEMO && !!userId?.startsWith(PREFIX);
/** SQL: `userId` isn't a hidden sample account. True when there's no user at all. */
export const notDemoSql = (userId: string) => (SHOW_DEMO ? "true" : `coalesce(left(${userId}, ${PREFIX.length}) <> '${PREFIX}', true)`);
