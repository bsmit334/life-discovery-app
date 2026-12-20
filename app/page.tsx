import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { allPublished } from "@/lib/services";

export const dynamic = "force-dynamic";

export default async function Landing() {
  const u = await currentUser();
  if (u) redirect(u.role === "admin" ? "/admin" : "/home");
  const photos = (await allPublished()).filter((a) => a.isDemo && a.media.url).slice(0, 18);
  return (
    <main className="landing">
      <div className="collage" aria-hidden>
        {photos.map((a) => <img key={a.id} src={a.media.url} alt="" />)}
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
        <p className="muted small" style={{ marginTop: 28 }}>London and Toronto, Ontario · photos on this page are demo content</p>
      </div>
    </main>
  );
}
