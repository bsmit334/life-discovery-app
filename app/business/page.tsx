import { slidesOf } from "@/lib/postMedia";
import Link from "next/link";
import Nav from "@/components/Nav";
import BusinessForm from "@/components/BusinessForm";
import { ClaimForm, ListingPanel } from "@/components/BusinessDashboard";
import { requirePageUser } from "@/lib/session";
import { getActivity, mySubmissions } from "@/lib/services";
import { listingDeals, listingStats, myClaims, myListings, officialPlacesOf } from "@/lib/business";
import { withProof } from "@/lib/claimProof";
import { ClaimProof, OfficialPlaces } from "@/components/ClaimProof";
import { ensureUsername, getProfile, postsForActivity } from "@/lib/social";
import { storageMode } from "@/lib/storage";
import BusinessGrowth from "@/components/BusinessGrowth";
import { entitlements, PLANS } from "@/lib/bizPlans";
import { myPlacements } from "@/lib/placements";
import { allFlags } from "@/lib/flags";
import PromotePanel from "@/components/PromotePanel";
import { myOrders } from "@/lib/promote";
import { stripeConfigured } from "@/lib/stripe";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ claim?: string; paid?: string; cancelled?: string }> };

/** Business dashboard: claim your listing, post deals and clips, and see how it's doing. */
export default async function Page({ searchParams }: Props) {
  const { claim, paid, cancelled } = await searchParams;
  const u = await requirePageUser({ next: claim ? `/business?claim=${encodeURIComponent(claim)}` : "/business" });
  const [listings, claims, subs] = await Promise.all([myListings(u.id), myClaims(u.id), mySubmissions(u.id)]);
  const live = listings.filter((a) => a.status === "published");
  const panels = await Promise.all(
    live.map(async (a) => ({
      activity: { id: a.id, title: a.title, address: a.address },
      stats: await listingStats(u.id, a.id),
      deals: await listingDeals(u.id, a.id),
      clips: (await postsForActivity(a.id, u.id, 30)).filter((p) => p.userId === u.id).map((p) => ({ id: p.id, kind: p.mediaKind, slide: slidesOf(p)[0] })),
    })),
  );
  const [plan, placements, flags] = await Promise.all([entitlements(u.id), myPlacements(u.id), allFlags()]);
  const featuredOn = flags.featured_placements;
  const orders = flags.business_promote ? await myOrders(u.id) : [];
  const pending = await withProof(claims.filter((c) => c.status === "pending"));
  const [official, username] = await Promise.all([officialPlacesOf(u.id), ensureUsername(u.id)]);
  const isBusiness = (await getProfile(username, u.id))?.profile.accountType === "business";
  const prefill = claim ? await getActivity(claim, u.id) : null;
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="narrow stack">
        <Link href="/settings" className="muted small">Back to settings</Link>
        <h1>Business dashboard</h1>
        <p className="muted">Free during the pilot. Claim your location, show your account and posts on it, add deals and clips, and see how many people view, save and plan it. We show you totals only, never who.</p>

        {isBusiness && (
          <div className="panel">
            <h2>Your page</h2>
            <p className="muted small">Your business page can have its own schedule, events, products and featured items, apart from your posts. People can follow your schedule, invite friends to a date and send it to their chats.</p>
            <Link href={`/u/${username}`} className="btn primary">Edit your page</Link>
          </div>
        )}
        {official.length > 0 && <OfficialPlaces places={official} username={username} />}
        {panels.map((p) => <ListingPanel key={p.activity.id} {...p} uploads={storageMode() !== "off"} offers={flags.first_timer_offers} />)}

        {pending.length > 0 && (
          <div className="panel" id="prove">
            <h2>Prove it&apos;s yours</h2>
            <p className="muted small">We check every claim so nobody can take over a place that isn&apos;t theirs. One check is enough, and then we take a last look ourselves.</p>
            {pending.map((c) => <ClaimProof key={c.id} initial={c} />)}
          </div>
        )}

        {flags.business_promote && (
          <PromotePanel
            listings={live.map((a) => ({ id: a.id, title: a.title }))}
            orders={orders}
            payments={stripeConfigured()}
            notice={paid ? "Payment received. We check every ad before it goes live, usually within a day." : cancelled ? "Payment cancelled. Nothing was charged." : undefined}
          />
        )}

        <BusinessGrowth featuredOn={featuredOn} plan={plan} pro={PLANS.pro} placements={placements} listings={live.map((a) => ({ id: a.id, title: a.title }))} />

        <ClaimForm username={username} prefill={prefill && prefill.address ? { id: prefill.id, title: prefill.title, address: prefill.address } : null} />

        {subs.length > 0 && (
          <div className="panel">
            <h2>Activities you submitted</h2>
            {subs.map((s) => <div key={s.id} className="list-row" style={{ justifyContent: "space-between" }}><Link href={`/activity/${s.id}`} style={{ fontWeight: 600 }}>{s.title}</Link><span className="pill static">{s.status}</span></div>)}
          </div>
        )}
        <details className="panel">
          <summary style={{ cursor: "pointer", fontWeight: 600 }}>Not listed yet? Submit a new activity</summary>
          <p className="muted small" style={{ marginTop: 12 }}>We'll show it to people looking for something new and link to your booking page. A curator reviews it first. We can't promise traffic or sales.</p>
          <BusinessForm />
        </details>
      </div>
    </main>
  );
}
