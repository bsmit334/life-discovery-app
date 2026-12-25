import Link from "next/link";
import Nav from "@/components/Nav";
import StoryRow from "@/components/StoryRow";
import RangeParam from "@/components/RangeParam";
import { meets, moneyIn, rangeText, readRange } from "@/lib/ownRange";
import { pageViewer } from "@/lib/session";
import { currentCity } from "@/lib/city";
import { unsplash } from "@/lib/photos";
import { guideFor } from "@/lib/guides";
import { BIZ_GROUPS, GROUPS, HUSTLES, RULES, SCAMS, SCAM_LINKS, localList, type GroupId } from "@/lib/hustles";
import { outHref, outRel } from "@/lib/affiliate";
import { memberSkills, ratingSummaries } from "@/lib/community";
import { RatingBadge } from "@/components/Stars";

export const dynamic = "force-dynamic";
export const unstable_dynamicStaleTime = 300; // kept a while after a visit: lib/keptPages.ts

type Card = { href: string; title: string; summary: string; photo: string; startup: string; earn: string; skill?: boolean };

function Cards({ items }: { items: Card[] }) {
  return (
    <div className="trip-grid">
      {items.map((c) => (
        <Link key={c.href} href={c.href} className="trip-card">
          <span className="trip-photo" style={{ backgroundImage: `url(${c.photo})` }} />
          <span className="trip-body">
            <span className="muted small">{c.skill ? "New skill · " : ""}Startup {c.startup}</span>
            <h2>{c.title}</h2>
            <p className="small clamp2">{c.summary}</p>
            <span className="small hs-earn">{c.earn}</span>
          </span>
        </Link>
      ))}
    </div>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<{ g?: string; cost?: string }> }) {
  // Anyone can browse; saving or planning asks a signed-out visitor to sign up.
  const { user: u } = await pageViewer();
  const city = await currentCity();
  const sp = await searchParams;
  const group = GROUPS.some((g) => g.id === sp.g) ? (sp.g as GroupId) : null;

  const cards: (Card & { group: GroupId })[] = [
    ...HUSTLES.map((h) => ({ href: `/hustles/${h.id}`, title: h.title, summary: h.summary, photo: unsplash(h.photo, 640, 0.66), startup: h.startup, earn: h.earn, skill: h.kind === "skill", group: h.group })),
    ...Object.entries(BIZ_GROUPS).flatMap(([id, g]) => {
      const b = guideFor(id);
      if (!b) return [];
      const fact = (k: string) => b.facts.find(([x]) => x === k)?.[1] ?? "";
      return [{ href: `/activity/${id}`, title: b.title, summary: b.summary, photo: unsplash(b.photos[0], 640, 0.66), startup: fact("Startup cost"), earn: `People charge ${fact("What people charge")}`, group: g }];
    }),
  ];
  const inGroup = group ? cards.filter((c) => c.group === group) : cards;
  const cost = readRange(sp.cost);
  const costOf = (c: Card) => moneyIn(c.startup);
  const shown = cost ? inGroup.filter((c) => { const m = costOf(c); return m && meets(m, cost); }) : inGroup;
  const unsaid = cost ? inGroup.filter((c) => !costOf(c)) : [];
  const tab = (g?: string) => { const q = new URLSearchParams({ ...(g ? { g } : {}), ...(cost ? { cost: rangeText(cost) } : {}) }).toString(); return `/hustles${q ? `?${q}` : ""}`; };
  const help = localList("business", city.id);
  const makers = localList("makers", city.id);
  const skills = await memberSkills(city.id, 12);
  const skillStars = await ratingSummaries(skills.map((s) => s.id));

  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <StoryRow current="/hustles" />
      <section className="guide-hero" style={{ backgroundImage: `linear-gradient(180deg,rgba(0,0,0,.15),rgba(0,0,0,.7)),url(${unsplash("1526367790999-0150786686a2", 1400, 0.4)})` }}>
        <div>
          <span className="guide-kicker">Side hustles and new skills · {city.full}</span>
          <h1>Make money, learn something</h1>
          <p>{cards.length} realistic ideas with a step-by-step start, honest earnings, startup costs, Ontario rules and real places in {city.name}. Save any of them to your Life Board as a roadmap.</p>
        </div>
      </section>

      <div className="tabs" role="navigation" aria-label="Kinds of hustle">
        <Link href={tab()} className={!group ? "on" : ""}>All</Link>
        {GROUPS.map((g) => <Link key={g.id} href={tab(g.id)} className={group === g.id ? "on" : ""}>{g.name}</Link>)}
      </div>
      {group && <p className="muted" style={{ margin: "-4px 0 12px" }}>{GROUPS.find((g) => g.id === group)!.blurb}</p>}

      <div className="range-set"><RangeParam name="cost" label="What you can put in to start" unit="$" own="My own" presets={[{ v: "", l: "Any" }, { v: "0-0", l: "Nothing" }, { v: "0-100", l: "Up to $100" }, { v: "100-500", l: "$100 to $500" }]} /></div>
      {!shown.length && <p className="muted center" style={{ padding: 24 }}>Nothing starts in that range. Try a wider one.</p>}
      <Cards items={shown} />
      {unsaid.length > 0 && <p className="muted small" style={{ margin: "10px 4px 0" }}>Startup cost varies too much to list for: {unsaid.map((c, i) => <span key={c.href}>{i > 0 && ", "}<Link href={c.href} className="linkish">{c.title}</Link></span>)}.</p>}

      <section className="cblock">
        <div className="row between">
          <h2 style={{ margin: 0 }}>Skills members added</h2>
          <Link href="/add?kind=skill" className="btn sm">Add a skill</Link>
        </div>
        {skills.length > 0 ? (
          <div className="place-row" style={{ marginTop: 12 }}>
            {skills.map((s) => (
              <Link prefetch={false} key={s.id} href={`/activity/${s.id}`} className="place-chip">
                {s.media.url ? <img src={s.media.url} alt="" loading="lazy" /> : <span className="chip-fallback" style={{ background: s.media.gradient }} />}
                <span>
                  <b className="ellipsis">{s.title}</b>
                  {skillStars[s.id] ? <RatingBadge {...skillStars[s.id]} size={12} /> : <span className="muted small ellipsis">{s.timeText}</span>}
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <p className="muted small">Know something worth learning? Add it with how to start, and people can rate it once they've tried it.</p>
        )}
      </section>

      <section className="hs-band">
        <h2>Before you start: the Ontario basics</h2>
        <div className="hs-rules">
          {(["tax", "platforms", "hst", "name"] as const).map((k) => (
            <div key={k} className="hs-rule">
              <b>{RULES[k].title}</b>
              <p className="small">{RULES[k].text}</p>
              <a className="link small" href={outHref(RULES[k].link.url, { src: "hustle" })} target="_blank" rel={outRel(RULES[k].link.url)}>{RULES[k].link.label} ↗︎</a>
            </div>
          ))}
        </div>
        <p className="muted small">Plain-language summaries, not tax or legal advice. Each links to the official page.</p>
      </section>

      <section className="hs-band warn">
        <h2>Scams that target people looking for side income</h2>
        <div className="hs-rules">
          {SCAMS.map((s) => (
            <div key={s.title} className="hs-rule">
              <b>{s.title}</b>
              <p className="small">{s.text}</p>
            </div>
          ))}
        </div>
        <div className="row" style={{ gap: 14, flexWrap: "wrap" }}>
          {SCAM_LINKS.map((l) => <a key={l.url} className="link small" href={outHref(l.url, { src: "hustle" })} target="_blank" rel={outRel(l.url)}>{l.label} ↗︎</a>)}
        </div>
      </section>

      {[help, makers].filter((x) => x.spots.length).map((x) => (
        <section key={x.title} className="cblock">
          <h2>{x.title} in {city.name}</h2>
          <ul className="hs-spots">
            {x.spots.map((s) => (
              <li key={s.name}>
                <a href={outHref(s.url, { src: "hustle" })} target="_blank" rel={outRel(s.url)}><b>{s.name}</b> ↗︎</a>
                {s.address && <span className="muted small">{s.address}</span>}
                <span className="small">{s.note}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
