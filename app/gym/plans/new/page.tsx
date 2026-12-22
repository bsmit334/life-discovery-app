import Link from "next/link";
import Icon from "@/components/Icon";
import Nav from "@/components/Nav";
import PlanEditor from "@/components/own/PlanEditor";
import { startFrom } from "@/lib/ownGuides";
import { requirePageUser } from "@/lib/session";
import { storageMode } from "@/lib/storage";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const { from } = await searchParams;
  const u = await requirePageUser({ next: `/gym/plans/new${from ? `?from=${encodeURIComponent(from)}` : ""}` });
  const start = await startFrom(u, "program", from);
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="mid">
        <Link href="/gym?tab=mine" className="icon-btn" aria-label="Back to my plans" style={{ marginBottom: 8 }}><Icon name="back" /></Link>
        <PlanEditor start={start ?? undefined} uploads={storageMode() !== "off"} />
      </div>
    </main>
  );
}
