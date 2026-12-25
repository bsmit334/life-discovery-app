"use client";
import "./section-card.css";
import Link from "next/link";
import type { SectionPick } from "@/lib/homeSections";
import Icon from "../Icon";
import Img from "../Img";
import { useImpressions } from "../track";

/** One of Lively's sections in the middle of Home, with something from it. The photo and button open the section, the line below opens the example. */
export default function SectionCard({ pick }: { pick: SectionPick }) {
  const seen = useImpressions();
  const { activity: a, reasons } = pick.example;
  return (
    <section className="sec-card" ref={seen} data-activity={a.id} data-slot={pick.example.slot} data-section={pick.id}>
      <Link prefetch={false} href={pick.href} className="sec-open">
        <Img media={{ ...a.media, large: a.media.large ?? a.media.url }} large wait alt="" />
        <span className="sec-words"><h2>{pick.title}</h2><span className="sec-go">{pick.go}</span></span>
      </Link>
      <Link prefetch={false} href={`/activity/${a.id}`} className="sec-example">
        <span><b>{a.title}</b><span>{reasons[0] ?? a.address ?? a.costText}</span></span>
        <Icon name="right" size={18} />
      </Link>
    </section>
  );
}
