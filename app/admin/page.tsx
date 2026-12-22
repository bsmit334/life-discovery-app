import Nav from "@/components/Nav";
import AdminPanel from "@/components/AdminPanel";
import AnalyticsPanel from "@/components/AnalyticsPanel";
import SitePhotosPanel from "@/components/SitePhotosPanel";
import { adminSitePhotos } from "@/lib/sitephoto";
import EventsAdmin from "@/components/events/EventsAdmin";
import { adminEvents } from "@/lib/cityEvents";
import { adminAnalytics } from "@/lib/analytics";
import { requirePageUser } from "@/lib/session";
import { adminOverview } from "@/lib/services";
import { adminPostReports } from "@/lib/social";
import MessageReportsPanel from "@/components/messages/MessageReportsPanel";
import { adminMessageReports } from "@/lib/messages";
import { adminSuspended, adminUserReports } from "@/lib/blocks";
import ContactPanel from "@/components/ContactPanel";
import { adminContacts } from "@/lib/contact";
import CommentsPanel from "@/components/CommentsPanel";
import AccountsPanel from "@/components/AccountsPanel";
import { adminComments } from "@/lib/comments";
import { adminAccounts } from "@/lib/accountReview";
import ClaimsPanel from "@/components/ClaimsPanel";
import RatingReportsPanel from "@/components/RatingReportsPanel";
import { adminRatingReports } from "@/lib/community";
import { adminOfficial } from "@/lib/business";
import { adminClaims } from "@/lib/claimProof";
import RevenuePanel from "@/components/RevenuePanel";
import { adminPicks } from "@/lib/picks";
import { adminOrders } from "@/lib/promote";
import { adminClaimTotals } from "@/lib/offers";
import { stripeConfigured } from "@/lib/stripe";
import { allFlags } from "@/lib/flags";
import { referralStats } from "@/lib/affiliateServer";
import { adminPlacements } from "@/lib/placements";
import { adminSubscriptions } from "@/lib/bizPlans";
import GrowthPanel from "@/components/GrowthPanel";
import PromoAdmin from "@/components/PromoAdmin";
import { growthDashboard } from "@/lib/growth";
import { adminPromo } from "@/lib/eventPromo";

export const dynamic = "force-dynamic";

export default async function Page() {
  const u = await requirePageUser({ admin: true });
  return (
    <main className="page">
      <Nav admin name={u.name} />
      <div className="mid stack">
        <h1>Curation & admin</h1>
        <p className="muted">Review business submissions, handle reports, tune tags and quality (they feed the recommendations), and watch pilot metrics.</p>
        <CommentsPanel initial={await adminComments(u.id)} />
        <AccountsPanel initial={await adminAccounts(u.id)} />
        <ContactPanel initial={await adminContacts(u.id)} />
        <GrowthPanel initial={await growthDashboard(u.id).catch(() => ({ available: false as const }))} />
        <PromoAdmin initial={await adminPromo(u.id)} />
        <ClaimsPanel initial={{ claims: await adminClaims(u.id), official: await adminOfficial(u.id) }} />
        <RevenuePanel initial={{ flags: await allFlags(), referrals: await referralStats(u.id), placements: await adminPlacements(u.id), subs: await adminSubscriptions(u.id), picks: await adminPicks(u.id), orders: await adminOrders(u.id), claims: await adminClaimTotals(u.id), stripe: stripeConfigured() }} />
        <AnalyticsPanel initial={await adminAnalytics(u.id)} />
        <SitePhotosPanel initial={await adminSitePhotos(u.id).catch(() => null)} />
        <EventsAdmin initial={await adminEvents(u.id).catch(() => null)} />
        <MessageReportsPanel initial={await adminMessageReports(u.id)} />
        <RatingReportsPanel initial={await adminRatingReports(u.id).catch(() => [])} />
        <AdminPanel initial={{ ...(await adminOverview(u.id)), postReports: await adminPostReports(u.id), userReports: await adminUserReports(u.id), suspended: await adminSuspended(u.id) }} />
      </div>
    </main>
  );
}
