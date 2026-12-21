// Shared by the server and the browser: the default words for a "My first ___" card.
/** "Beginner wheel-throwing night" -> "beginner wheel-throwing night"; keeps names like "London Knights game". */
export function defaultLabel(title: string): string {
  const t = title.trim().replace(/^.*?\bmy first\s+/i, "").replace(/[.!]+$/, "");
  if (!t) return "";
  const [w] = t.split(/\s+/);
  return w.length > 1 && w[1] === w[1].toLowerCase() && !/^(London|Ontario|Canada|Toronto)$/.test(w) ? t[0].toLowerCase() + t.slice(1) : t;
}
