import Link from "next/link";
import { cookies } from "next/headers";
import Poster from "./Poster";
import InviteAnswer from "./InviteAnswer";
import { dateLabel, longDateLabel } from "@/components/events/format";
import { timesIn } from "@/lib/calendarKinds";
import { cityToday } from "@/lib/dates";
import { memberAnswer } from "@/lib/friends";
import { GUEST_COOKIE, guestAnswer } from "@/lib/planGuests";
import type { PublicPlan } from "@/lib/growth";

function whoIsIn(p: PublicPlan): string {
  const others = p.goingCount - (p.sharerIn ? 1 : 0);
  if (p.sharerIn) return others === 0 ? `${p.owner.name} is going. Be the first to join.` : `${p.owner.name} is going with ${others} ${others === 1 ? "other" : "others"}.`;
  return p.goingCount === 0 ? `${p.owner.name} shared this plan. Nobody's in yet.` : `${p.goingCount} ${p.goingCount === 1 ? "person is" : "people are"} in so far.`;
}

/** The page a friend opens from a plan's invite link: the poster, the details and one question. */
export default async function PlanInvite({ token, plan: p, user }: { token: string; plan: PublicPlan; user: { id: string } | null }) {
  const key = (await cookies()).get(GUEST_COOKIE)?.value;
  const [guest, mine] = await Promise.all([guestAnswer(p.planId, key), user ? memberAnswer(p.planId, user.id) : null]);
  const isHost = !!user && mine?.isOwner;
  const past = !!p.planDate && p.planDate < cityToday();
  const place = p.stops.length ? p.stops[0].address : p.activity?.address;
  const timeText = p.timeText || p.stops[0]?.timeText || "";
  const day = p.planDate ? longDateLabel(p.planDate) : p.nights.length > 1 ? `Deciding between ${p.nights.map((n) => dateLabel(n)).join(" or ")}` : "Day to be decided";
  const initial = user
    ? mine && mine.status !== "invited" ? { name: "", status: mine.status } : null
    : guest.answer;
  const when = [day, p.timeText].filter(Boolean).join(", ");
  return (
    <div className="invite">
      <Poster heading look={p.look} plan={{ title: p.title, planDate: p.planDate, timeText, motif: p.motif, photo: p.activity?.image }} />
      <div className="invite-body">
        <div>
          <p className="invite-who">{whoIsIn(p)}</p>
          <p style={{ margin: 0 }}>{when}</p>
          {!p.stops.length && p.activity && <p style={{ margin: 0 }}><Link href={`/activity/${p.activity.id}`} className="linkish">{p.activity.title}</Link>{p.activity.address && <span className="muted">, {p.activity.address}</span>}</p>}
          {p.stops.length > 0 && (
            <ol className="invite-stops">
              {p.stops.map((s, i) => (
                <li key={i}>
                  <span className="muted small">{[s.timeText, s.label].filter(Boolean).join(", ")}</span>
                  {s.spot ? <b>{s.href?.startsWith("/") ? <Link href={s.href}>{s.spot}</Link> : s.spot}</b> : <b>{s.choices > 1 ? `${s.choices} spots to choose from` : "Somewhere the group picked"}</b>}
                </li>
              ))}
            </ol>
          )}
          {p.note && <p className="invite-note">{p.note}</p>}
        </div>
        {past ? (
          <p className="invite-closed">This one has already happened.</p>
        ) : isHost ? (
          <div className="invite-answer">
            <p style={{ margin: 0 }}>This is what your friends see. They can answer with just a first name.</p>
            <Link href={`/plan/${p.planId}`} className="btn primary block">Back to your plan</Link>
          </div>
        ) : !user && !guest.available ? (
          <Link href={`/signup?next=${encodeURIComponent(`/s/${token}`)}`} className="btn primary block">Join Lively to say you&apos;re in</Link>
        ) : (
          <InviteAnswer
            key={user ? "member" : "guest"} token={token} host={p.owner.name} member={!!user} initial={initial} claim={user && !initial ? guest.answer?.status : undefined}
            calendar={p.planDate ? { uid: `plan-${p.planId}`, title: p.title, date: p.planDate, ...timesIn(timeText), place, path: `/s/${token}` } : undefined}
            directions={place ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(place)}` : undefined}
            planHref={mine && mine.status !== "out" ? `/plan/${p.planId}` : undefined}
          />
        )}
        {!user && (
          <p className="invite-join">
            Lively helps you find new things to do and people to do them with. <Link href={`/signup?next=${encodeURIComponent(`/s/${token}`)}`} className="linkish">Join free</Link> or <Link href={`/login?next=${encodeURIComponent(`/s/${token}`)}`} className="linkish">log in</Link>.
          </p>
        )}
      </div>
    </div>
  );
}
