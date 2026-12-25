// How a workout plan, a cookbook or your own list looks on the board: what's next, what's for dinner, what's in it.
import type { ReactNode } from "react";
import Icon from "../../Icon";
import { pageVars } from "../JournalSetup";
import { PIECE_KINDS, youtubeId, type Piece } from "@/lib/boardPieces";
import { shown, type BookKind } from "@/lib/bookKinds";
import { addDays, cityToday, fmtDate } from "@/lib/dates";
import { mondayOf } from "@/lib/journalKinds";
import { smallPhoto } from "@/lib/photoSize";
import { shortName } from "@/lib/shortName";
import { nextUp, weekSlots, type WorkoutLog, type WorkoutPlan } from "@/lib/workoutKinds";
import type { Cookbook } from "@/lib/cookbookKinds";
import type { Collection } from "@/lib/collectionKinds";

export type BookPiece = Extract<Piece, { kind: BookKind }>;
/** trained is what you've done lately, from every plan. */
export default function BookFace({ piece: p, trained, follow }: { piece: BookPiece; trained?: WorkoutLog[] | null; follow?: string }) {
  if (p.kind === "workout") return <WorkoutFace p={p.data} logs={(trained ?? []).filter((l) => l.planId === p.id)} follow={follow} />;
  return p.kind === "cookbook" ? <CookbookFace b={p.data} follow={follow} /> : <ListFace c={p.data} follow={follow} />;
}

function Face({ kind, look, follow, strip = [], kick, title, children }: { kind: BookKind; look: { color: string | null; font: WorkoutPlan["look"]["font"]; cover: string | null }; follow?: string; /** Photos from inside, when it has no cover of its own. */ strip?: string[]; kick: string; title: string; children: ReactNode }) {
  const cover = shown(look.cover), pics = cover ? [] : strip.slice(0, 3);
  return (
    <span className={`tm pf pf-j pf-b ${cover ? "pic" : pics.length ? "strip" : ""}`} style={pageVars(look, follow)}>
      {cover && <img src={smallPhoto(cover)} alt="" loading="lazy" referrerPolicy="no-referrer" />}
      {pics.length > 0 && <span className="pf-strip">{pics.map((u) => <img key={u} src={u} alt="" loading="lazy" referrerPolicy="no-referrer" />)}</span>}
      <span className="pf-in">
        <small className="pf-kick"><Icon name={PIECE_KINDS[kind].icon} size={12} /> <span>{kick}</span></small>
        <b className="pf-title">{shortName(title, 40)}</b>
        {children}
      </span>
    </span>
  );
}

function WorkoutFace({ p, logs, follow }: { p: WorkoutPlan; logs: WorkoutLog[]; follow?: string }) {
  const today = cityToday(), mon = mondayOf(today), next = nextUp(p, logs, today), slots = weekSlots(p, logs, today);
  const when = !next ? "" : next.when === "today" ? "Today" : next.when === "later" ? fmtDate(next.day!, { weekday: "long" }) : "Next";
  return (
    <Face kind="workout" look={p.look} follow={follow} kick={next ? `${when}: ${shortName(next.workout.name, 24)}` : "Workout plan"} title={p.title}>
      {p.by === "days" && slots.length > 0 && <span className="pf-days">{Array.from({ length: 7 }, (_, n) => addDays(mon, n)).map((d) => { const on = slots.filter((s) => s.day === d); return <span key={d}><i className={!on.length ? "off" : on.every((s) => s.done) ? "yes" : ""} />{fmtDate(d, { weekday: "narrow" })}</span>; })}</span>}
      <span className="pf-foot"><span>{p.by === "days" && slots.length ? `${slots.filter((s) => s.done).length} of ${slots.length} done this week` : p.workouts.length ? `${logs.filter((l) => l.day >= mon).length} done this week` : "Tap to add your first workout"}</span></span>
    </Face>
  );
}

const pics = (xs: { photo: string | null; link: string | null }[]) => [...new Set(xs.flatMap((x) => { const p = shown(x.photo), yt = !p && x.link ? youtubeId(x.link) : null; return p ? [smallPhoto(p)] : yt ? [`https://i.ytimg.com/vi/${yt}/hqdefault.jpg`] : []; }))];

function CookbookFace({ b, follow }: { b: Cookbook; follow?: string }) {
  const m = b.meals.find((x) => x.day === cityToday()), meal = m ? m.text || b.entries.find((e) => e.id === m.entry)?.title : "", n = b.entries.length, buy = b.shop.filter((s) => !s.done).length;
  return (
    <Face kind="cookbook" look={b.look} follow={follow} strip={pics(b.entries)} kick={meal ? `Today: ${shortName(meal, 24)}` : "Cookbook"} title={b.title}>
      <span className="pf-foot"><span>{n ? `${n} ${n === 1 ? "recipe" : "recipes"}${buy ? `, ${buy} to buy` : ""}` : "Tap to add a recipe"}</span></span>
    </Face>
  );
}

function ListFace({ c, follow }: { c: Collection; follow?: string }) {
  const n = c.items.length, strip = pics(c.items), last = c.statuses[c.statuses.length - 1];
  const left = c.items.filter((t) => !last || t.status !== last.id);
  return (
    <Face kind="collection" look={c.look} follow={follow} strip={strip} kick={n ? `${n} ${n === 1 ? "thing" : "things"}` : "Your list"} title={c.title}>
      {!n ? <span className="pf-foot"><span>Tap to add the first one</span></span> : !strip.length && !c.look.cover && <span className="pf-rows">{(left.length ? left : c.items).slice(0, 4).map((t) => <span key={t.id}><i />{shortName(t.title, 24)}</span>)}</span>}
    </Face>
  );
}
