// A plan piece as it looks on the board: a flow chart you can read, a ticket, a list, a budget.
// It fills whatever tile it's given and everything in it scales with the tile. Tapping it opens the real one.
import type { CSSProperties, ReactNode } from "react";
import Icon from "../Icon";
import { bestOf, sayRecord } from "@/lib/records";
import { smallPhoto } from "@/lib/photoSize";
import { BOOKING_TYPES, PIECE_KINDS, budgetSum, trackerGoal, isVideo, linkInfo, trackerNow, youtubeId, type Piece } from "@/lib/boardPieces";
import Mood from "./Mood";
import { pageVars } from "./JournalSetup";
import BookFace from "./books/BookFace";
import type { WorkoutLog } from "@/lib/workoutKinds";
import { photoSrc } from "@/lib/albums";
import { addDays, cityToday, daysUntil, fmtDate } from "@/lib/dates";
import { mondayOf, pageDay, step, type Journal, type JournalPeek } from "@/lib/journalKinds";
import { dollars, shortRange } from "@/lib/ranges";
import { fitText, shortName } from "@/lib/shortName";
import { FLOW_BOX, FLOW_COLORS, drawFlow, flowProgress, skippedIn, type Flow } from "@/lib/flow";

/** A plan piece's name, for its tile. */
export function pieceTitle(p: Piece): string {
  if (p.kind === "flow") return p.data.goal;
  if (p.kind === "board") return PIECE_KINDS.board.label;
  return p.data.title || PIECE_KINDS[p.kind].label;
}
const dayOf = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
const away = (d: string) => {
  const n = daysUntil(d);
  return n === 0 ? "Today" : n === 1 ? "Tomorrow" : n > 1 ? `In ${n} days` : "";
};

export default function PlanFace({ piece: p, photo, peek, trained, follow }: { piece: Piece; photo?: string | null; peek?: JournalPeek; trained?: WorkoutLog[] | null; follow?: string }) {
  if (p.kind === "flow") return <FlowFace flow={p.data} photo={photo ?? null} />;
  if (p.kind === "journal") return <JournalFace j={p.data} peek={peek} follow={follow} />;
  if (p.kind === "workout" || p.kind === "cookbook" || p.kind === "collection") return <BookFace piece={p} trained={trained} follow={follow} />;
  const card = (kicker: string, body: ReactNode, tone = "") => (
    <span className={`tm pf ${tone}`}>
      <span className="pf-in"><small className="pf-kick"><Icon name={PIECE_KINDS[p.kind].icon} size={12} /> <span>{kicker}</span></small>{body}</span>
    </span>
  );
  switch (p.kind) {
    case "booking": {
      // The confirmation number stays inside: the board is the part people see over your shoulder.
      const b = p.data, soon = b.start ? away(b.start) : "";
      return card(b.type === "other" ? "Save the date" : BOOKING_TYPES[b.type], (
        <>
          <b className="pf-title">{shortName(b.title, 40)}</b>
          <span className="pf-foot"><span>{b.start ? `${dayOf(b.start)}${b.end ? ` to ${dayOf(b.end)}` : ""}` : b.place}</span>{soon && <em>{soon}</em>}</span>
        </>
      ), "ticket");
    }
    case "link": {
      const k = linkInfo(p.data.url), yt = youtubeId(p.data.url);
      if (isVideo(p.data.url)) return <span className="tm pf pf-video">{yt && <img src={`https://i.ytimg.com/vi/${yt}/hqdefault.jpg`} alt="" loading="lazy" referrerPolicy="no-referrer" />}<span className="pf-play"><Icon name="play" size={16} /></span><b className="pf-title">{shortName(p.data.title, 40)}</b></span>;
      return card(k.label, <><span className="pf-file" style={{ background: k.tone }}>{k.short}</span><b className="pf-title">{shortName(p.data.title, 40)}</b></>);
    }
    case "list": {
      const done = p.data.items.filter((x) => x.done).length;
      const rows = [...p.data.items].sort((a, b) => Number(a.done) - Number(b.done)).slice(0, 5);
      return card(p.data.items.length ? `${done} of ${p.data.items.length} done` : "Checklist", (
        <>
          <b className="pf-title">{shortName(p.data.title, 40)}</b>
          <span className="pf-rows">{rows.map((x) => <span key={x.id} className={x.done ? "done" : ""}><i />{shortName(x.text, 24)}</span>)}</span>
        </>
      ));
    }
    case "budget": {
      const s = budgetSum(p.data);
      return card(p.data.title, (
        <>
          <b className={`pf-num ${s.totalMax > s.total ? "two" : ""}`}>{shortRange(s.total, s.totalMax)}</b>
          <span className="pf-foot"><span>{p.data.target !== null ? `of ${shortRange(p.data.targetFrom ?? p.data.target, p.data.target)}` : `${shortRange(s.paid, s.paidMax)} paid`}</span></span>
          {p.data.target !== null && <Meter pct={(s.total / p.data.target) * 100} over={s.left! < 0} />}
        </>
      ));
    }
    case "tracker": {
      const { now, pct } = trackerNow(p.data), u = p.data.unit;
      const n = (x: number) => (u === "$" ? dollars(x) : `${x.toLocaleString()}${u ? ` ${u}` : ""}`);
      return card(p.data.title, <><b className="pf-num">{n(now)}</b><span className="pf-foot"><span>of {trackerGoal(p.data).map(n).join(" to ")}</span></span><Meter pct={pct} /></>);
    }
    case "note":
      return card("Note", <>{p.data.title && <b className="pf-title">{shortName(p.data.title, 40)}</b>}<span className="pf-text">{p.data.text}</span></>, "sticky");
    case "records": {
      const rows = p.data.items.flatMap((i) => { const b = bestOf(i); return b ? [{ i, b }] : []; }).sort((x, y) => y.b.at.localeCompare(x.b.at)).slice(0, 4);
      return card(p.data.title, rows.length
        ? <span className="pf-prs">{rows.map(({ i, b }) => <span key={i.id}><small>{i.name}</small><b>{sayRecord(i, b)}</b></span>)}</span>
        : <b className="pf-title">{p.data.items.length ? "Tap to add your first result" : "Tap to add your records"}</b>);
    }
    case "recipe":
    case "program": {
      const g = p.data;
      const words = <><b className="pf-title">{shortName(g.title, 40)}</b>{g.facts && <span className="pf-foot"><span>{g.facts}</span></span>}</>;
      return g.photo ? <span className="tm pf pf-photo"><img src={smallPhoto(g.photo)} alt="" loading="lazy" referrerPolicy="no-referrer" /><span className="pf-in">{words}</span></span> : card(PIECE_KINDS[p.kind].label, words);
    }
    default:
      return null;
  }
}

function Meter({ pct, over }: { pct: number; over?: boolean }) {
  return <span className={`pf-meter ${over ? "over" : ""}`}><i style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} /></span>;
}

/** A journal's cover: which days or weeks have a page and how they felt. Never what you wrote. */
export function JournalFace({ j, peek, follow }: { j: Journal; peek?: JournalPeek; follow?: string }) {
  const today = cityToday(), now = pageDay(j.every, today), start = j.every === "week" ? step("week", now, -5) : mondayOf(today);
  const slots = Array.from({ length: j.every === "week" ? 6 : 7 }, (_, n) => (j.every === "week" ? step("week", start, n) : addDays(start, n)));
  const at = (d: string) => peek?.recent.find((r) => r.every === j.every && r.day === d);
  const marked = j.goals.filter((g) => at(now)?.goals?.includes(g.id)).length;
  const pic = j.cover ? peek?.photo : null;
  return (
    <span className={`tm pf pf-j ${pic ? "pic" : `jpaper-${j.paper}`}`} style={pageVars(j, follow)}>
      {pic && <img src={photoSrc(pic, "small")} alt="" loading="lazy" />}
      <span className="pf-in">
        <small className="pf-kick"><Icon name="book" size={12} /> <span>{j.every === "week" ? "Every week" : "Every day"}</span></small>
        <b className="pf-title">{shortName(j.title, 40)}</b>
        <span className="pf-days">{slots.map((d) => { const r = at(d); return <span key={d}>{r?.mood ? <Mood n={r.mood} /> : <i className={r ? "yes" : ""} />}{j.every === "day" && fmtDate(d, { weekday: "narrow" })}</span>; })}</span>
        <span className="pf-foot"><span>{at(now) ? (!j.words ? (j.every === "week" ? "This week" : "Today") : j.every === "week" ? "This week is started" : "Today is written") : !j.words ? "Mark your goals" : j.every === "week" ? "Write this week's page" : "Write today's page"}</span>{j.goals.length > 0 && <span>{marked} of {j.goals.length} {j.goals.length === 1 ? "goal" : "goals"}</span>}</span>
      </span>
    </span>
  );
}

function FlowFace({ flow, photo }: { flow: Flow; photo: string | null }) {
  const d = drawFlow(flow), pr = flowProgress(flow), off = skippedIn(flow);
  const at = (x: number, y: number, w: number, h: number): CSSProperties => ({ left: `${(x / d.w) * 100}%`, top: `${(y / d.h) * 100}%`, width: `${(w / d.w) * 100}%`, height: `${(h / d.h) * 100}%` });
  return (
    <span className="tm pf pf-flow">
      <span className="pf-chart">
        <span className="pf-draw" style={{ "--ar": d.w / d.h, "--u": `${100 / d.w}cqw` } as CSSProperties}>
          <svg viewBox={`0 0 ${d.w} ${d.h}`} aria-hidden>{d.lines.map(([a, b, c, e], k) => <line key={k} x1={a} y1={b} x2={c} y2={e} />)}</svg>
          <span className={`pf-goal ${photo ? "pic" : ""}`} style={at(0, 0, d.w, FLOW_BOX.goal)}>
            {photo && <img src={photo} alt="" referrerPolicy="no-referrer" />}
            <span><small>My goal</small><b style={{ fontSize: `calc(var(--u) * ${fitText(flow.goal, d.w - 24, FLOW_BOX.goal - 20, 21, 9)})` }}>{flow.goal}</b></span>
          </span>
          {d.boxes.map(({ node: n, x, y }) => (
            <span key={n.id} className={`pf-step ${n.done ? "done" : ""} ${pr.next?.id === n.id && !n.done ? "next" : ""} ${n.kind ?? ""} ${off.has(n.id) ? "off" : ""}`} style={at(x, y, FLOW_BOX.w, FLOW_BOX.h)}>
              {n.branch && <em>{n.branch}</em>}
              <span style={n.color ? { background: FLOW_COLORS[n.color], color: "#1f1b17" } : undefined}><i>{n.kind === "milestone" ? <Icon name="star" size={9} /> : n.kind === "decision" && !n.done ? "?" : n.done && <Icon name="check" size={9} />}</i><b style={{ fontSize: `calc(var(--u) * ${fitText(n.title, FLOW_BOX.w - 36, FLOW_BOX.h - 4, 12.5, 7)})` }}>{shortName(n.title, 60)}</b></span>
            </span>
          ))}
        </span>
      </span>
      <span className="pf-bar"><Meter pct={pr.total ? (pr.done / pr.total) * 100 : 0} /><small>{pr.total ? `${pr.done} of ${pr.total} done` : "Tap to add steps"}{d.more > 0 && `, ${d.more} more inside`}</small></span>
    </span>
  );
}
