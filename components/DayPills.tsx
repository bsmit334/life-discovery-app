"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";

/** The row of days on Going out. The one that's showing is always scrolled into view. */
export default function DayPills({ days }: { days: { href: string; label: string; on: boolean }[] }) {
  const row = useRef<HTMLElement>(null);
  const at = days.findIndex((d) => d.on);
  useEffect(() => {
    const r = row.current, on = r?.children[at] as HTMLElement | undefined;
    if (r && on) r.scrollTo({ left: on.offsetLeft - r.offsetLeft - (r.clientWidth - on.offsetWidth) / 2 });
  }, [at]);
  return (
    <nav className="pills day-pills" aria-label="Which day" ref={row}>
      {days.map((d) => <Link key={d.href} href={d.href} className={`pill ${d.on ? "on" : ""}`} aria-current={d.on ? "date" : undefined} replace scroll={false} prefetch={false}>{d.label}</Link>)}
    </nav>
  );
}
