import type { Metadata } from "next";
import Link from "next/link";
import Nav from "@/components/Nav";
import WatchPlanner from "@/components/watch/WatchPlanner";
import { requirePageUser } from "@/lib/session";
import { currentCity } from "@/lib/city";
import { cityToday } from "@/lib/going";
import { homesOn } from "@/lib/planHome";
import { GAMES, MOVIES } from "@/lib/watch";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Plan a watch party · Lively" };

type Props = { searchParams: Promise<{ game?: string; movie?: string; invite?: string }> };

/** Start a watch party. ?game= or ?movie= fills in what and when; without one you type your own. */
export default async function Page({ searchParams }: Props) {
  const { game, movie, invite } = await searchParams;
  const q = new URLSearchParams(Object.entries({ game, movie, invite }).filter((x): x is [string, string] => typeof x[1] === "string")).toString();
  const u = await requirePageUser({ next: `/watch/new${q ? `?${q}` : ""}` });
  const today = cityToday();
  const g = GAMES.find((x) => x.id === game && x.date >= today) ?? null;
  const m = g ? null : MOVIES.find((x) => x.id === movie) ?? null;
  const city = await currentCity();
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="narrow">
        <Link href={m ? "/watch?tab=movies" : "/watch"} className="muted small">Back to games and movies</Link>
        <WatchPlanner key={q} game={g} movie={m} today={today} cityName={city.name} homes={await homesOn()}
          invited={(invite ?? "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean).slice(0, 30)} />
      </div>
    </main>
  );
}
