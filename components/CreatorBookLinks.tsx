import { outHref, searchLinks } from "@/lib/affiliate";
import { CITIES, cityOfId } from "@/lib/cities";
import { CREATOR_PROGRAMS, creatorDisclosure, type EarningIds } from "@/lib/creatorEarn";

/**
 * Booking links under a creator's post about a place, carrying the creator's own referral IDs
 * (Viator, GetYourGuide, Booking.com). Only programs the creator has set show up, so a creator
 * without IDs shows nothing here. The disclosure sits right next to the links.
 */
export default function CreatorBookLinks({ username, postId, activityId, activityTitle, ids, query, src = "post" }: {
  username: string; postId?: string; activityId?: string; activityTitle?: string; ids: EarningIds;
  /** Search for this instead of the place (a guide's city). */ query?: string; src?: string;
}) {
  const set = CREATOR_PROGRAMS.map((p) => p.id).filter((id) => ids[id]);
  if (!set.length) return null;
  const city = activityId ? cityOfId(activityId) : "any";
  const where = city === "any" ? "" : ` ${CITIES[city].full}`;
  const q = query ?? `${(activityTitle ?? "").replace(/^Day trip: /, "")}${where}`;
  if (!q.trim()) return null;
  const links = searchLinks({ tours: q, stays: q }, set);
  if (!links.length) return null;
  return (
    <div className="referral-links" style={{ marginTop: 10 }}>
      <span className="quick-label">Plan it with @{username}</span>
      <div className="row">
        {links.map((l) => <a key={l.url} className="quick-chip" href={outHref(l.url, { src, a: activityId, creator: username, post: postId })} target="_blank" rel="sponsored noopener noreferrer">{l.label}</a>)}
      </div>
      {creatorDisclosure(username, links.map((l) => l.url), ids).map((d) => <p key={d} className="muted small" style={{ margin: 0 }}>{d}</p>)}
    </div>
  );
}
