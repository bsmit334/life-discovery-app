import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import Nav from "@/components/Nav";
import SwipeShared from "@/components/swipe/SwipeShared";
import { cityToday } from "@/lib/dates";
import { GUEST_COOKIE } from "@/lib/planGuests";
import { currentUser } from "@/lib/session";
import { stackView } from "@/lib/swipeTogether";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ code?: string }> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const v = await stackView({}, (await params).id, (await searchParams).code).catch(() => null);
  if (!v) return { title: "Swipe with friends · Lively", robots: { index: false } };
  const title = `${v.owner.name} wants to swipe with you`, description = `${v.total} things to do. Swipe through them and see what you both pick.`;
  return { title: `${title} · Lively`, description, robots: { index: false }, openGraph: { title, description, images: v.covers.slice(0, 1).map((url) => ({ url })) } };
}

/** A stack shared with friends. The link's code is the way in; no account is needed to swipe. */
export default async function Page({ params, searchParams }: Props) {
  const { id } = await params;
  const { code } = await searchParams;
  const u = await currentUser();
  const v = await stackView(u ? { userId: u.id } : { guestKey: (await cookies()).get(GUEST_COOKIE)?.value }, id, code);
  return (
    <main className="page swipe-page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      {v ? <SwipeShared initial={v} code={code} today={cityToday()} /> : (
        <div className="narrow panel center" style={{ marginTop: 16 }}>
          <h2>This stack isn&apos;t available</h2>
          <p className="muted">It may have closed, or the link is missing part of its code. Ask your friend to send it again.</p>
          <Link href="/swipe" className="btn primary">Swipe on your own</Link>
        </div>
      )}
    </main>
  );
}
