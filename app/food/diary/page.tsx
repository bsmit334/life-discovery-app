import type { Metadata } from "next";
import Diary from "@/components/food/Diary";
import FoodTabs from "@/components/food/FoodTabs";
import Link from "next/link";
import { helperLink } from "@/lib/helper";
import { helperHref } from "@/lib/helper/kinds";
import Nav from "@/components/Nav";
import { cityToday } from "@/lib/dates";
import { diaryDay, readDiary } from "@/lib/foodDiary";
import { myGuides } from "@/lib/ownGuides";
import { requirePageUser } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Food diary · Lively", robots: { index: false } };

/** What you ate, for your eyes only. */
export default async function Page({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const u = await requirePageUser({ next: "/food/diary" });
  const day = diaryDay((await searchParams).day);
  const [d, mine] = await Promise.all([readDiary(u.id, day), myGuides(u.id, "recipe")]);
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <FoodTabs on="diary" />
      {!d.available ? <div className="panel mid"><h1>Food diary</h1><p>This isn&apos;t switched on yet. It needs a quick database update.</p></div>
        : <>{d.settings && (await helperLink(u)) && <p><Link className="btn sm" href={helperHref("food")}>Change it by asking</Link></p>}<Diary key={day} day={day} today={cityToday()} entries={d.entries} week={d.week} recent={d.recent} settings={d.settings} canTarget={d.canTarget} recipes={mine.guides.map((g) => ({ id: g.id, title: g.title, ...g.data.nutrition }))} /></>}
    </main>
  );
}
