import Link from "next/link";
import Nav from "@/components/Nav";
import { currentUser } from "@/lib/session";
import { COMMUNITIES } from "@/lib/communities";
import { CITIES } from "@/lib/cities";

export const metadata = { title: "Schools and communities · Lively" };

/** Every campus and community page, for sharing in clubs, residences and rec leagues. */
export default async function Page() {
  const u = await currentUser();
  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <div className="narrow stack">
        <h1 style={{ fontSize: 24, margin: 0 }}>Schools and communities</h1>
        {(["london", "toronto"] as const).map((city) => (
          <section key={city} className="stack">
            <h2 className="section-title">{CITIES[city].name}</h2>
            <div className="row">{COMMUNITIES.filter((c) => c.city === city).map((c) => <Link key={c.slug} href={`/c/${c.slug}`} className="chip">{c.name}</Link>)}</div>
          </section>
        ))}
      </div>
    </main>
  );
}
