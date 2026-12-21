import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { headers } from "next/headers";
import RefCapture from "@/components/RefCapture";
import Avatar from "@/components/Avatar";
import { currentUser } from "@/lib/session";
import { inviterByCode, recordInviteOpen } from "@/lib/growth";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  const who = await inviterByCode(code);
  if (!who) return { title: "Lively" };
  const title = `${who.name} invited you to Lively`;
  const description = "Find new things to try around the city, and people to try them with. Free.";
  const image = `/api/og/join/${code}`;
  return { title, description, robots: { index: false }, openGraph: { title, description, images: [{ url: image, width: 1200, height: 630 }] }, twitter: { card: "summary_large_image", title, description, images: [image] } };
}

/** Someone's personal invite link. Joining from here counts as their invite. */
export default async function Page({ params }: Props) {
  const { code } = await params;
  const who = await inviterByCode(code);
  if (!who) notFound();
  const u = await currentUser();
  const ua = (await headers()).get("user-agent");
  after(() => recordInviteOpen(who.id, u?.id ?? null, ua));
  return (
    <main style={{ minHeight: "100dvh", background: "var(--cream)", padding: "32px 16px 48px" }}>
      <RefCapture code={code} source="invite" />
      <div className="narrow stack" style={{ maxWidth: 460 }}>
        <Link href="/" aria-label="Lively"><img src="/brand/lively-logo.png" alt="Lively" style={{ height: 40, width: "auto", margin: "0 auto 8px", display: "block" }} /></Link>
        <div className="panel center stack">
          <div style={{ display: "flex", justifyContent: "center" }}><Avatar p={who} size={72} /></div>
          <h1 style={{ margin: 0 }}>{who.name} invited you to Lively</h1>
          <p className="muted" style={{ margin: 0 }}>Find things worth trying around the city: events, food, classes, trails and nights out. Save them to your Life Board and go on your own, with friends or with a group.</p>
          {u ? (
            <>
              <p className="small" style={{ margin: 0 }}>You&apos;re already on Lively.</p>
              {who.username && <Link href={`/u/${who.username}`} className="btn primary block">See {who.name}&apos;s profile</Link>}
            </>
          ) : (
            <>
              <Link href={`/signup?ref=${code}`} className="btn primary block">Join Lively, it&apos;s free</Link>
              <Link href="/discover" className="btn block">Look around first</Link>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
