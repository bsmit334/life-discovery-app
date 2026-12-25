import Link from "next/link";
import { unsplash } from "@/lib/photos";

/** Every section of Lively, one tap away: a row of round photo circles, like Instagram stories. */
export const SECTIONS = [
  { href: "/events", label: "What's on", photo: "1501281668745-f7f57925c3b4" },
  { href: "/occasions", label: "Occasions", photo: "1577998474517-7eeeed4e448a" },
  { href: "/going", label: "Going out", photo: "1514933651103-005eec06c04b" },
  { href: "/watch", label: "Watch", photo: "1517604931442-7e0c8ed2963c" },
  { href: "/music", label: "Music", photo: "1505740420928-5e560c06d30e" },
  { href: "/food", label: "Food", photo: "1517248135467-4c7edcad34c4" },
  { href: "/travel", label: "Travel", photo: "1665618980645-ca9cd5e68508" },
  { href: "/gym", label: "Gym & sports", photo: "1741478551868-a17b1644228d" },
  { href: "/style", label: "Style", photo: "1520006403909-838d6b92c22e" },
  { href: "/careers", label: "Careers", photo: "1505373877841-8d25f7d46678" },
  { href: "/hustles", label: "Side hustles", photo: "1552346154-21d32810aba3" },
  { href: "/skills", label: "Skills", photo: "1510915361894-db8b60106cb1" },
  { href: "/guide", label: "Guide", photo: "1501761095094-94d36f57edbb" },
] as const;

export const SECTION_PATHS = SECTIONS.map((s) => s.href);

/** Just the circles, for a row that already has something else in it (Home puts "Your story" first). */
export function SectionCircles({ current }: { current?: string }) {
  return (
    <>
      {SECTIONS.map((s) => (
        <Link prefetch={false} key={s.href} href={s.href} className={`story ${current === s.href ? "on" : ""}`} aria-current={current === s.href ? "page" : undefined}>
          <span className="story-ring"><img src={unsplash(s.photo, 160, 1)} alt="" loading="lazy" /></span>
          <span className="story-label">{s.label}</span>
        </Link>
      ))}
    </>
  );
}

export default function StoryRow({ current }: { current?: string }) {
  return <nav className="stories" aria-label="Sections"><SectionCircles current={current} /></nav>;
}
