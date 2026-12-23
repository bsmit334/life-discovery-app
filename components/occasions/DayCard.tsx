import Link from "next/link";
import { unsplash } from "@/lib/photos";
import { inDays, occasionById, occasionHref, type Coming } from "@/lib/occasions";

export const longDay = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-CA", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });

/** One big day: when it is, and the question to start with. */
export default function DayCard({ c, big }: { c: Coming; big?: boolean }) {
  const o = occasionById(c.id)!;
  return (
    <Link prefetch={false} href={occasionHref(c.id)} className={`oc-day ${big ? "big" : ""}`}>
      <img src={unsplash(o.photo, big ? 1000 : 560, big ? 0.625 : 0.75)} alt="" loading={big ? "eager" : "lazy"} />
      <span className="oc-when">{inDays(c.days)}</span>
      <span className="oc-words"><b>{o.name}</b><span>{o.ask}</span><span className="oc-date">{longDay(c.date)}</span></span>
    </Link>
  );
}
