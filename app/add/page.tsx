import Link from "next/link";
import Nav from "@/components/Nav";
import AddForm from "@/components/AddForm";
import { currentCity } from "@/lib/city";
import { myAdditions, PLACE_KINDS, type AddKind } from "@/lib/community";
import { requirePageUser } from "@/lib/session";
import { storageMode } from "@/lib/storage";

export const dynamic = "force-dynamic";

/** Members add places, activities and skills (events have their own form at /events/new). */
export default async function Page({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const u = await requirePageUser();
  const { kind } = await searchParams;
  const start: AddKind = kind === "activity" || kind === "skill" ? kind : "place";
  const [city, mine] = await Promise.all([currentCity(), myAdditions(u.id)]);
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="mid stack">
        <AddForm kind={start} cityName={city.name} uploads={storageMode() !== "off"} placeKinds={PLACE_KINDS} />
        {mine.length > 0 && (
          <div className="panel">
            <h3 style={{ marginTop: 0 }}>Added by you</h3>
            {mine.map((a) => (
              <div key={a.id} className="list-row" style={{ justifyContent: "space-between" }}>
                <Link href={`/activity/${a.id}`} style={{ fontWeight: 600 }}>{a.title}</Link>
                <span className="pill static">{a.status === "published" ? "live" : a.status}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
