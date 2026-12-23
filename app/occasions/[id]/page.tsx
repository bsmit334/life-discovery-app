import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Nav from "@/components/Nav";
import { longDay } from "@/components/occasions/DayCard";
import OccasionPage from "@/components/occasions/OccasionPage";
import "@/components/occasions/occasions.css";
import { currentCity } from "@/lib/city";
import { cityToday } from "@/lib/going";
import { occasionIdeas } from "@/lib/occasionIdeas";
import { comingUp, inDays, occasionById, readDetails } from "@/lib/occasions";
import { unsplash } from "@/lib/photos";
import { pageViewer } from "@/lib/session";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const o = occasionById((await params).id);
  return o ? { title: `${o.name} · Lively`, description: o.line } : {};
}

/** Ideas for one occasion. The details people add are in the address. */
export default async function Page({ params, searchParams }: Props) {
  const o = occasionById((await params).id);
  if (!o) notFound();
  const details = readDetails(new URLSearchParams(Object.entries(await searchParams).filter((x): x is [string, string] => typeof x[1] === "string")));
  const { user: u, id: viewer } = await pageViewer();
  const city = await currentCity();
  const today = cityToday();
  const when = comingUp(today).find((c) => c.id === o.id);
  const ideas = await occasionIdeas(viewer, o, details, city.id);
  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <div className="mid">
        <Link href="/occasions" className="muted small">Plan something else</Link>
        <header className="oc-hero">
          <img src={unsplash(o.photo, 1200, 0.625)} alt="" />
          {when && <span className="oc-when">{inDays(when.days)}</span>}
          <div><h1>{o.name}</h1><p>{when ? `${longDay(when.date)}. ${o.ask}` : o.line}</p></div>
        </header>
        <OccasionPage occasion={{ id: o.id, name: o.name, dated: !!o.on, tips: o.tips }} details={details} ideas={ideas} today={today} city={city.name} />
      </div>
    </main>
  );
}
