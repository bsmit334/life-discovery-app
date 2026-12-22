import Link from "next/link";
import { notFound } from "next/navigation";
import Icon from "@/components/Icon";
import Nav from "@/components/Nav";
import RecipeEditor from "@/components/own/RecipeEditor";
import { readOwnGuide } from "@/lib/ownGuides";
import { requirePageUser } from "@/lib/session";
import { storageMode } from "@/lib/storage";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = await requirePageUser({ next: `/food/recipes/${id}/edit` });
  const g = await readOwnGuide(u, id, "recipe");
  if (!g || g === "login" || !g.mine) notFound();
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="mid">
        <Link href={`/food/recipes/${id}`} className="icon-btn" aria-label="Back" style={{ marginBottom: 8 }}><Icon name="back" /></Link>
        <RecipeEditor id={id} start={g} uploads={storageMode() !== "off"} />
      </div>
    </main>
  );
}
