import { OCCUPATIONS } from "@/lib/careers/catalog";
import Nav from "@/components/Nav";
import CareerHub from "@/components/careers/CareerHub";
import { CAREER_GUIDES } from "@/lib/guides/career";
import { pageViewer } from "@/lib/session";
import StoryRow from "@/components/StoryRow";

export const dynamic = "force-dynamic";
export const unstable_dynamicStaleTime = 300; // kept a while after a visit: lib/keptPages.ts

export default async function Page() {
  // Anyone can browse; saving or planning asks a signed-out visitor to sign up.
  const { user: u } = await pageViewer();
  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <StoryRow current="/careers" />
      <div className="mid">
        <CareerHub guides={CAREER_GUIDES.map((g) => ({ id: g.id, kind: g.kind, title: g.title, summary: g.summary }))} nocCount={OCCUPATIONS.length} />
      </div>
    </main>
  );
}
