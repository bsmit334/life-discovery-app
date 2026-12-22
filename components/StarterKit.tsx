import { AMAZON_DISCLOSURE, DISCLOSURE, kitLinks, outHref } from "@/lib/affiliate";
import { activePrograms } from "@/lib/affiliateServer";
import { kitFor } from "@/lib/kits";

/**
 * "Starter kit": the few things a beginner needs, as store search links with Lively's referral ID.
 * Shows nothing until at least one of the kit's stores is set up, and always shows the commission note.
 */
export default function StarterKit({ item, src }: { item: { title: string; tags?: string[]; placeKind?: string }; src: string }) {
  const kit = kitFor(item);
  if (!kit) return null;
  const links = kitLinks(kit.items, activePrograms());
  if (!links.length) return null;
  return (
    <div className="referral-links">
      <span className="quick-label">{kit.title}</span>
      <div className="row">
        {links.map((l) => <a key={l.url} className="quick-chip" href={outHref(l.url, { src })} target="_blank" rel="sponsored noopener noreferrer">{l.label} ↗︎</a>)}
      </div>
      <p className="muted small" style={{ margin: 0 }}>{DISCLOSURE}{links.some((l) => l.program === "amazon") ? ` ${AMAZON_DISCLOSURE}` : ""}</p>
    </div>
  );
}
