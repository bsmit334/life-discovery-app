import { OCCUPATIONS } from "@/lib/careers/catalog";
import Nav from "@/components/Nav";
import CareerHub from "@/components/careers/CareerHub";
import { CAREER_GUIDES } from "@/lib/guides/career";
import { requirePageUser } from "@/lib/session";
import StoryRow from "@/components/StoryRow";

export const dynamic = "force-dynamic";

export default async function Page() {
  const u = await requirePageUser();
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <StoryRow current="/careers" />
      <div className="mid">
        <CareerHub guides={CAREER_GUIDES.map((g) => ({ id: g.id, kind: g.kind, title: g.title, summary: g.summary }))} nocCount={OCCUPATIONS.length} />
      </div>
    </main>
  );
}
