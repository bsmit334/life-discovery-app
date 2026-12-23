import Link from "next/link";
import Nav from "@/components/Nav";
import { SavedList, UsualSpots } from "@/components/PlaceRows";
import { currentCity } from "@/lib/city";
import { nightOptions } from "@/lib/going";
import { savedPlaces } from "@/lib/saved";
import { requirePageUser } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Saved places · Lively" };

/** Every place you've saved, with who's going soon. The same saves as the Life Board, as a list. */
export default async function Page() {
  const u = await requirePageUser({ next: "/saved" });
  const { usual, places, own } = await savedPlaces(u.id, (await currentCity()).id);
  const nights = nightOptions();
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="mid stack">
        <div className="center" style={{ margin: "8px 0 2px" }}>
          <h1>Saved places</h1>
          <p className="muted" style={{ margin: 0 }}>The places on your Life Board, and who&apos;s going to them soon.</p>
        </div>
        <div className="row" style={{ justifyContent: "center" }}>
          <Link href="/map?mine=saved" className="btn sm">See them on the map</Link>
          <Link href="/going" className="btn sm">Going out</Link>
        </div>
        <UsualSpots spots={usual} nights={nights} />
        {places.length > 0 ? <SavedList places={places} nights={nights} /> : (
          <div className="panel stack" style={{ gap: 8 }}>
            <b>No saved places yet</b>
            <p className="muted small" style={{ margin: 0 }}>Tap Save on any bar, restaurant or spot and it lands here and on your Life Board.</p>
            <div className="row"><Link href="/map?filter=nightlife" className="btn primary sm">Find a night out</Link><Link href="/map" className="btn sm">Open the map</Link></div>
          </div>
        )}
        {own.length > 0 && (
          <section className="stack" style={{ gap: 8 }}>
            <h2 className="section-title" style={{ margin: 0 }}>Places you typed in</h2>
            {own.map((o) => <Link key={o.itemId} href="/board" className="out-mine"><b>{o.title}</b><span className="muted small">{o.address}</span></Link>)}
          </section>
        )}
      </div>
    </main>
  );
}
