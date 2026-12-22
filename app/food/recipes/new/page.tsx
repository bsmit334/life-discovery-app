import Link from "next/link";
import Icon from "@/components/Icon";
import Nav from "@/components/Nav";
import RecipeEditor from "@/components/own/RecipeEditor";
import { startFrom } from "@/lib/ownGuides";
import { requirePageUser } from "@/lib/session";
import { storageMode } from "@/lib/storage";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const { from } = await searchParams;
  const u = await requirePageUser({ next: `/food/recipes/new${from ? `?from=${encodeURIComponent(from)}` : ""}` });
  const start = await startFrom(u, "recipe", from);
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="mid">
        <Link href="/food?tab=cook" className="icon-btn" aria-label="Back to recipes" style={{ marginBottom: 8 }}><Icon name="back" /></Link>
        <RecipeEditor start={start ?? undefined} uploads={storageMode() !== "off"} />
      </div>
    </main>
  );
}
