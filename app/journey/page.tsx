import Journey from "@/components/Journey";
import Nav from "@/components/Nav";
import { requirePageUser } from "@/lib/session";
import { getActivity, listBoard, listReflections } from "@/lib/services";
import { listJourneyPhotos } from "@/lib/journey";
import { storageMode } from "@/lib/storage";

export const dynamic = "force-dynamic";

export default async function Page() {
  const u = await requirePageUser();
  const board = new Map((await listBoard(u.id)).map((b) => [b.id, b]));
  const rows = await Promise.all((await listReflections(u.id)).map(async (r) => {
    const b = r.boardItemId ? board.get(r.boardItemId) : undefined;
    const a = r.activityId ? await getActivity(r.activityId, u.id).catch(() => null) : null;
    const [lead, ...rest] = r.text.split(": ");
    const custom = !b && !a && rest.length > 0;
    return { ...r, title: b?.title ?? a?.title ?? (custom ? lead : "An experience"), text: custom ? rest.join(": ") : r.text, media: a?.media };
  }));
  const photos = await listJourneyPhotos(u.id);
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <Journey reflections={rows} photos={photos.photos} photosOn={photos.available && storageMode() !== "off"} />
    </main>
  );
}
