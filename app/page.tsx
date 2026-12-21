import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { allPublished } from "@/lib/services";

export const dynamic = "force-dynamic";

export default async function Landing() {
  const u = await currentUser();
  if (u) redirect(u.role === "admin" ? "/admin" : "/home");
  // Real London places and guides first (their own photos where we have them), demo cards only to fill gaps.
  const all = (await allPublished()).filter((a) => a.media.url || a.media.site);
  const seen = new Set<string>();
  const photos = [...all.filter((a) => !a.isDemo && a.placeKind !== "eatery"), ...all.filter((a) => a.isDemo)]
    .filter((a) => { const src = a.media.site?.image ?? a.media.url ?? ""; if (seen.has(src)) return false; seen.add(src); return true; })
    .slice(0, 18);
  return (
    <main className="landing">
      <div className="collage" aria-hidden>
        {photos.map((a) => <img key={a.id} src={a.media.site?.image ?? a.media.url} alt="" />)}
      </div>
      <div className="landing-copy">
        <img src="/brand/lively-logo.png" alt="Lively" className="landing-logo" />
        <h1>When was the last time you did something for the first time?</h1>
        <p className="muted" style={{ fontSize: 18 }}>
          Hobbies, local experiences, trips and goals, picked for you, with everything you need to take the first step.
        </p>
        <div className="row" style={{ marginTop: 16 }}>
          <Link href="/signup" className="btn primary">Get started</Link>
          <Link href="/login" className="btn">Log in</Link>
        </div>
        <p style={{ marginTop: 12 }}><Link href="/discover" className="linkish">Look around first: ideas, places and what's on in London →</Link></p>
        <p className="muted small" style={{ marginTop: 28 }}>London, Ontario pilot · real local places and events, plus a few sample ideas marked as demos</p>
      </div>
    </main>
  );
}
