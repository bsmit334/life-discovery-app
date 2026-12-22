import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Avatar from "@/components/Avatar";
import Icon from "@/components/Icon";
import Nav from "@/components/Nav";
import { ItemActions } from "@/components/PageSections";
import { cityToday, daysUntil } from "@/lib/dates";
import { KIND_INFO, whenLabel } from "@/lib/pageKinds";
import { pageItem, sectionPath } from "@/lib/pages";
import { getActivity } from "@/lib/services";
import { GUEST_ID, pageViewer } from "@/lib/session";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ username: string; id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = await pageItem((await params).id, GUEST_ID);
  if (!r) return { title: "Lively", robots: { index: false } };
  const title = `${r.owner.name}: ${r.item.title}`;
  const description = [whenLabel(r.item), r.item.venue, r.item.priceText, r.item.detail].filter(Boolean).join(" · ").slice(0, 200) || `From ${r.owner.name} on Lively.`;
  const image = r.item.imageUrl ?? r.owner.avatarUrl;
  return { title: `${title} · Lively`, description, openGraph: { title, description, type: "website", images: image ? [{ url: image }] : undefined } };
}

/** One game, event, product or featured item from a business page. */
export default async function Page({ params }: Props) {
  const { user: u, id: viewer } = await pageViewer();
  const r = await pageItem((await params).id, viewer);
  if (!r) notFound();
  const { item: i, owner, section } = r;
  const place = i.activityId ? await getActivity(i.activityId, viewer) : null;
  const over = !!i.date && i.date < cityToday();
  const days = i.date ? daysUntil(i.date) : null;
  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <div className="narrow">
        <Link href={sectionPath(owner, section.id)} className="icon-btn" aria-label={`Back to ${section.title}`} style={{ marginBottom: 8 }}><Icon name="back" /></Link>
        <article className="pi-page">
          {i.imageUrl && <img src={i.imageUrl} alt="" className="pi-hero" />}
          <Link href={`/u/${owner.username}`} className="pi-owner"><Avatar p={{ username: owner.username, name: owner.name, avatarUrl: owner.avatarUrl }} size={32} /><span><b>{owner.name}</b><span className="muted small">{section.title}</span></span></Link>
          <h1>{i.title}</h1>
          {(i.status !== "published" || over || days === 0 || days === 1 || i.side) && (
            <div className="row pi-tags">
              {i.status === "cancelled" && <span className="pi-tag bad">Cancelled</span>}
              {i.status === "hidden" && <span className="pi-tag bad">Taken down</span>}
              {i.status === "published" && (over ? <span className="pi-tag">Over</span> : days === 0 ? <span className="pi-tag on">Today</span> : days === 1 ? <span className="pi-tag on">Tomorrow</span> : null)}
              {i.side && <span className="pi-tag">{i.side === "home" ? "Home" : "Away"}</span>}
            </div>
          )}
          <dl className="pi-facts">
            {i.date && <div><dt>When</dt><dd>{whenLabel(i)}</dd></div>}
            {i.venue && <div><dt>Where</dt><dd>{place ? <Link href={`/activity/${place.id}`} className="linkish">{i.venue}</Link> : i.venue}</dd></div>}
            {i.priceText && <div><dt>Price</dt><dd>{i.priceText}</dd></div>}
            {i.result && <div><dt>Result</dt><dd>{i.result}</dd></div>}
          </dl>
          {i.detail && <p className="pi-detail">{i.detail}</p>}
          <ItemActions item={i} owner={owner} guest={!u} over={over} isMe={u?.id === owner.id} admin={u?.role === "admin"} linkLabel={KIND_INFO[section.kind].link} />
        </article>
      </div>
    </main>
  );
}
