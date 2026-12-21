import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { currentUser } from "@/lib/session";
import { getFirstCard } from "@/lib/firsts";
import DeleteFirstCard from "@/components/DeleteFirstCard";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const card = await getFirstCard((await params).id);
  if (!card) return { title: "Lively" };
  const title = `${card.name ? `${card.name}'s` : "My"} first ${card.label}`;
  const image = `/api/firsts/${card.id}/image`;
  return { title: `${title} · Lively`, description: "Trying new things in London, Ontario with Lively.", openGraph: { title, images: [{ url: image, width: 1080, height: 1350 }] }, twitter: { card: "summary_large_image", images: [image] } };
}

/** Public page for a shared "My first ___" card. No sign-in needed. */
export default async function Page({ params }: Props) {
  const u = await currentUser();
  const card = await getFirstCard((await params).id, u?.id);
  if (!card) notFound();
  return (
    <main style={{ minHeight: "100dvh", background: "var(--cream)", padding: "32px 16px 48px" }}>
      <div className="narrow stack" style={{ maxWidth: 460 }}>
        <Link href="/" aria-label="Lively"><img src="/brand/lively-logo.png" alt="Lively" style={{ height: 40, width: "auto", margin: "0 auto 8px" }} /></Link>
        <div className="first-card"><img src={`/api/firsts/${card.id}/image`} alt={`My first ${card.label}`} /></div>
        <div className="panel center stack">
          <h2>What will your next first be?</h2>
          <p className="muted">Lively helps you find new things to try around London, Ontario, and remember the ones you loved.</p>
          {card.activityId && u && <Link href={`/activity/${card.activityId}`} className="btn">See {card.activityTitle}</Link>}
          <Link href={u ? "/home" : "/signup"} className="btn primary block">{u ? "Find something new" : "Join Lively, it's free"}</Link>
        </div>
        {card.isMine && <DeleteFirstCard id={card.id} />}
      </div>
    </main>
  );
}
