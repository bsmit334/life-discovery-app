import { currentCityId } from "@/lib/city";
import Nav from "@/components/Nav";
import NewPost from "@/components/NewPost";
import { requirePageUser } from "@/lib/session";
import { allPublished } from "@/lib/services";
import { ensureUsername } from "@/lib/social";
import { storageMode } from "@/lib/storage";

export const dynamic = "force-dynamic";

export default async function Page() {
  const u = await requirePageUser();
  const ideas = (await allPublished(await currentCityId())).map((a) => ({ id: a.id, title: a.title })).sort((a, b) => a.title.localeCompare(b.title));
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="mid">
        <h1 style={{ fontSize: 24, margin: "4px 4px 16px" }}>New post</h1>
        <NewPost ideas={ideas} username={await ensureUsername(u.id)} enabled={storageMode() !== "off"} />
      </div>
    </main>
  );
}
