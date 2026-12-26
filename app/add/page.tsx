import Link from "next/link";
import Nav from "@/components/Nav";
import AddForm from "@/components/AddForm";
import RemoveAddition from "@/components/RemoveAddition";
import { notFound } from "next/navigation";
import { currentCity } from "@/lib/city";
import { additionToEdit, myAdditions, PLACE_KINDS, type AddKind } from "@/lib/community";
import { requirePageUser } from "@/lib/session";
import { storageMode } from "@/lib/storage";

export const dynamic = "force-dynamic";

/** Members add places, activities and skills (events have their own form at /events/new). */
export default async function Page({ searchParams }: { searchParams: Promise<{ kind?: string; edit?: string }> }) {
  const { kind, edit } = await searchParams;
  const u = await requirePageUser({ next: kind ? `/add?kind=${encodeURIComponent(kind)}` : "/add" });
  const start: AddKind = kind === "activity" || kind === "skill" ? kind : "place";
  const [city, mine] = await Promise.all([currentCity(), myAdditions(u.id)]);
  const editing = edit ? await additionToEdit(u.id, edit).catch(() => null) : undefined;
  if (editing === null) notFound();
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="mid stack">
        <AddForm key={edit ?? "new"} editing={editing} kind={start} cityName={city.name} uploads={storageMode() !== "off"} placeKinds={PLACE_KINDS} />
        {!editing && mine.length > 0 && (
          <div className="panel">
            <h3 style={{ marginTop: 0 }}>Added by you</h3>
            {mine.map((a) => (
              <div key={a.id} className="list-row" style={{ justifyContent: "space-between" }}>
                <Link href={`/activity/${a.id}`} style={{ fontWeight: 600 }}>{a.title}</Link>
                <span className="row" style={{ gap: 14, flexWrap: "nowrap" }}>
                  {a.status !== "published" && <span className="muted small">Hidden</span>}
                  <Link prefetch={false} href={`/add?edit=${a.id}`} className="linkish small">Edit</Link>
                  <RemoveAddition id={a.id} title={a.title} />
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
