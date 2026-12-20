import Journey from "@/components/Journey";
import Nav from "@/components/Nav";
import { requirePageUser } from "@/lib/session";
import { getActivity, listBoard, listReflections } from "@/lib/services";

export const dynamic = "force-dynamic";

export default async function Page() {
  const u = await requirePageUser();
  const board = new Map((await listBoard(u.id)).map((b) => [b.id, b]));
  const rows = await Promise.all((await listReflections(u.id)).map(async (r) => {
    const b = r.boardItemId ? board.get(r.boardItemId) : undefined;
    const a = r.activityId ? await getActivity(r.activityId, u.id) : null;
    const [lead, ...rest] = r.text.split(": ");
    const custom = !b && !a && rest.length > 0;
    return { ...r, title: b?.title ?? a?.title ?? (custom ? lead : "An experience"), text: custom ? rest.join(": ") : r.text, media: a?.media };
  }));
  const loved = rows.filter((r) => r.enjoyment >= 4).length;
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="narrow">
        <div className="center" style={{ margin: "8px 0 18px" }}>
          <h1 style={{ fontSize: 32 }}>My Journey</h1>
          <p className="muted small" style={{ margin: 0 }}>{rows.length ? `${rows.length} firsts logged · ${loved} you loved` : "Things you've tried and what you thought"}</p>
        </div>
        <Journey reflections={rows} />
      </div>
    </main>
  );
}
