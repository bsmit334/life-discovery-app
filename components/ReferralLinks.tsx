import { AMAZON_DISCLOSURE, DISCLOSURE, outHref, searchLinks, type LinkKind } from "@/lib/affiliate";
import { activePrograms } from "@/lib/affiliateServer";

/**
 * Helpful "book it / learn it" search links (stays, tours, tickets, courses), each through a
 * referral program. Shows nothing until that program's ID is set in Vercel, and always shows the
 * commission note next to the links (Competition Bureau: disclose the connection).
 */
export default function ReferralLinks({ queries, title = "Book it", src }: { queries: Partial<Record<LinkKind, string>>; title?: string; src: string }) {
  const links = searchLinks(queries, activePrograms());
  if (!links.length) return null;
  return (
    <div className="referral-links">
      <span className="quick-label">{title}</span>
      <div className="row">
        {links.map((l) => <a key={l.url} className="quick-chip" href={outHref(l.url, { src })} target="_blank" rel="sponsored noopener noreferrer">{l.label} ↗︎</a>)}
      </div>
      <p className="muted small" style={{ margin: 0 }}>{DISCLOSURE}{links.some((l) => l.program === "amazon") ? ` ${AMAZON_DISCLOSURE}` : ""}</p>
    </div>
  );
}
