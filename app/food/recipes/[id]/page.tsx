import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import Icon from "@/components/Icon";
import LogRecipe from "@/components/food/LogRecipe";
import Nav from "@/components/Nav";
import OwnActions from "@/components/own/OwnActions";
import { helperLink } from "@/lib/helper";
import { readOwnGuide } from "@/lib/ownGuides";
import { loginUrl, pageViewer } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Recipe · Lively", robots: { index: false } };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { user: u } = await pageViewer();
  const { id } = await params;
  const g = await readOwnGuide(u, id, "recipe");
  if (g === "login") redirect(loginUrl(`/food/recipes/${id}`));
  if (!g) notFound();
  const r = g.data, n = r.nutrition;
  const facts = [["Serves", r.serves], ["Time", r.time], ["Calories", n.kcal === null ? null : `${n.kcal} a serving`], ["Protein", n.protein === null ? null : `${n.protein} g`], ["Carbs", n.carbs === null ? null : `${n.carbs} g`], ["Fat", n.fat === null ? null : `${n.fat} g`]].filter(([, v]) => v);
  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <div className="mid own-page">
        <Link href="/food?tab=cook" className="icon-btn" aria-label="Back to recipes" style={{ marginBottom: 8 }}><Icon name="back" /></Link>
        {r.photo && <img className="own-photo" src={r.photo} alt={g.title} />}
        <span className="muted small">{g.mine ? (g.hidden ? "Hidden by a curator. Only you can see it." : g.shared ? "Shared with other members" : "Only you can see this") : <>Recipe by <Link className="linkish" href={`/u/${g.by.username}`}>@{g.by.username}</Link></>}</span>
        <h1>{g.title}</h1>
        {r.about && <p className="own-about">{r.about}</p>}
        <OwnActions id={g.id} kind="recipe" mine={g.mine} shared={g.shared} hidden={g.hidden} admin={u?.role === "admin"} guest={!u} back="/food?tab=cook" helper={g.mine && (await helperLink(u))} />
        {facts.length > 0 && <div className="hs-facts">{facts.map(([k, v]) => <div key={String(k)}><span className="muted small">{k}</span><b>{v}</b></div>)}</div>}
        <div className="own-recipe">
          <section className="cblock"><h2>Ingredients</h2><ul className="hs-list">{r.ingredients.map((x, i) => <li key={i}>{x}</li>)}</ul></section>
          <section className="cblock"><h2>Steps</h2><ol className="hs-list">{r.method.map((x, i) => <li key={i}>{x}</li>)}</ol></section>
        </div>
        {r.tips && <section className="cblock"><h2>Notes</h2><p className="own-about">{r.tips}</p></section>}
        {(r.link || r.basedOn) && <p className="small muted">{r.basedOn && <>Based on {r.basedOn}. </>}{r.link && <a className="linkish" href={r.link} target="_blank" rel="noopener noreferrer nofollow">Where it came from ↗︎</a>}</p>}
        {u && <LogRecipe title={g.title} nutrition={n} />}
      </div>
    </main>
  );
}
