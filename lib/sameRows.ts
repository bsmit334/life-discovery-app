// Has a big table changed since we last read it? Answered by the database in one short line, so the rows themselves
// only cross the network when something did. They're about 5 MB a city, and Supabase counts every one sent.

/** `alias` is a table, or `(a.x, a.y)` for only the columns that matter: one that changes on its own would undo all this. Ask for this with the rows... */
export const ROW_MARK = (alias: string) => `hashtextextended(${alias}::text, 0)::text as row_mark`;
/** ...then later for this alone, with the same table and conditions. */
export const TABLE_MARK = (alias: string) => `count(*)::text || ':' || coalesce(sum(hashtextextended(${alias}::text, 0)), 0)::text as mark`;

/** The same mark, worked out from rows read with ROW_MARK. */
export const markOf = (rows: Record<string, unknown>[]): string => `${rows.length}:${rows.reduce((n, r) => n + BigInt(r.row_mark as string), BigInt(0))}`;
