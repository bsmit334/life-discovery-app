import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Nav from "@/components/Nav";
import StoryRow from "@/components/StoryRow";
import AskBox from "@/components/occasions/AskBox";
import DayCard from "@/components/occasions/DayCard";
import "@/components/occasions/occasions.css";
import Link from "next/link";
import { cityToday } from "@/lib/going";
import { ANY_TIME, comingUp, occasionHref, readAsk } from "@/lib/occasions";
import { unsplash } from "@/lib/photos";
import { pageViewer } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Plan something · Lively", description: "Birthdays, New Year's Eve, the Super Bowl, a date or a night out: places, events and ideas for it, and a plan your friends can vote on." };

/** Plan a big day or a get-together: say what it is, or pick one. ?q= is what somebody typed. */
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const { q } = await searchParams;
  const today = cityToday();
  if (typeof q === "string" && q.trim()) {
    const { id, details } = readAsk(q, today);
    redirect(occasionHref(id, details));
  }
  const { user: u } = await pageViewer();
  const [next, ...later] = comingUp(today).slice(0, 9);
  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <StoryRow current="/occasions" />
      <div className="mid">
        <div className="oc-top">
          <h1>What are you planning?</h1>
          <p className="muted">Say it in your own words. Add who it&apos;s for and what they like, or don&apos;t.</p>
          <AskBox big />
        </div>
        {next && <DayCard c={next} big />}
        <h2 className="section-title">Any time</h2>
        <div className="oc-any">
          {ANY_TIME.map((o) => (
            <Link prefetch={false} key={o.id} href={occasionHref(o.id)} className="oc-day">
              <img src={unsplash(o.photo, 480, 1)} alt="" loading="lazy" />
              <span className="oc-words"><b>{o.name}</b><span>{o.ask}</span></span>
            </Link>
          ))}
        </div>
        <h2 className="section-title">Coming up</h2>
        <div className="oc-row">{later.map((c) => <DayCard key={c.id} c={c} />)}</div>
      </div>
    </main>
  );
}
