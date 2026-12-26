import { notFound } from "next/navigation";
import Nav from "@/components/Nav";
import YearRecap from "@/components/year/YearRecap";
import { cityToday } from "@/lib/dates";
import { listJourneyPhotos } from "@/lib/journey";
import { requirePageUser } from "@/lib/session";
import { storageMode } from "@/lib/storage";
import { YEAR } from "@/lib/yearBoardKinds";
import { myYear } from "@/lib/yearBoards";
import { cleanYear } from "@/lib/yearKinds";
import { yearFor } from "@/lib/yearRecap";

export const dynamic = "force-dynamic";

/** Your year on Lively, as pages made to be posted. Only you can open it. */
export default async function Page({ params }: { params: Promise<{ year: string }> }) {
  const today = cityToday(), year = cleanYear((await params).year, today);
  if (!year) notFound();
  const u = await requirePageUser({ next: `/recap/${year}` });
  const [data, photos, next] = await Promise.all([yearFor(u.id, u.name, year), listJourneyPhotos(u.id), year === YEAR - 1 ? myYear(u.id) : null]);
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <YearRecap data={data} today={today} photosOn={photos.available && storageMode() !== "off"} next={next?.available ? (next.boards.length ? "open" : "start") : undefined} />
    </main>
  );
}
