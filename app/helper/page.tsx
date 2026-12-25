import type { Metadata } from "next";
import { notFound } from "next/navigation";
import HelperChat from "@/components/helper/HelperChat";
import Nav from "@/components/Nav";
import { helperMode, helperState } from "@/lib/helper";
import { cleanAbout } from "@/lib/helper/kinds";
import { PHRASES } from "@/lib/helper/practice";
import { requirePageUser } from "@/lib/session";
import "@/components/helper/helper.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Helper · Lively", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ about?: string }> }) {
  const about = cleanAbout((await searchParams).about);
  const u = await requirePageUser({ next: `/helper${about ? `?about=${about}` : ""}` });
  if (helperMode(u) === "off") notFound();
  const s = await helperState(u);
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      {s.ready ? <HelperChat initial={s} about={about} phrases={s.mode === "practice" ? PHRASES : undefined} />
        : <div className="panel mid"><h1>Helper</h1><p>This isn&apos;t switched on yet. It needs a quick database update.</p></div>}
    </main>
  );
}
