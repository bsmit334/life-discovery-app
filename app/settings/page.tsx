import Link from "next/link";
import Nav from "@/components/Nav";
import PreferencesForm from "@/components/PreferencesForm";
import AccountActions from "@/components/AccountActions";
import EditProfile from "@/components/EditProfile";
import { requirePageUser } from "@/lib/session";
import { getPreferences, listBoard, listReflections } from "@/lib/services";
import { getOwnProfile } from "@/lib/social";
import { storageMode } from "@/lib/storage";
import RemindersForm from "@/components/RemindersForm";
import { getReminderSettings } from "@/lib/notifications";
import { emailConfigured } from "@/lib/email";
import PhoneAlerts from "@/components/PhoneAlerts";
import MessageSettings from "@/components/messages/MessageSettings";
import { getMessageSettings } from "@/lib/messages";
import SharingSettings from "@/components/SharingSettings";
import { getBoardVisibility } from "@/lib/sharing";
import { listBlocked } from "@/lib/blocks";
import { isFindable } from "@/lib/people";
import { GetAppPanel } from "@/components/InstallTip";
import CommunitySettings from "@/components/CommunitySettings";
import { getCommunity } from "@/lib/growth";

export const dynamic = "force-dynamic";

export default async function Page() {
  const u = await requirePageUser({ next: "/settings" });
  const saved = (await listBoard(u.id)).length;
  const tried = (await listReflections(u.id)).length;
  const { available, ...reminders } = await getReminderSettings(u.id);
  const [boardVis, blocked, own, findable] = await Promise.all([getBoardVisibility(u.id), listBlocked(u.id), getOwnProfile(u.id), isFindable(u.id)]);
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="narrow stack">
        <div className="row between">
          <h1 style={{ fontSize: 24, margin: 0 }}>Settings</h1>
          <span className="muted small">{saved} saved · {tried} tried</span>
        </div>
        <EditProfile initial={own} uploads={storageMode() !== "off"} />
        <div className="row">
          <Link href="/board" className="btn">Life Board</Link>
          <Link href="/board?tab=journey" className="btn">Journey</Link>
          <Link href="/stories/settings" className="btn">Stories</Link>
          <Link href="/invite" className="btn">Invite friends</Link>
        </div>
        <CommunitySettings initial={await getCommunity(u.id)} />
        <h2 className="section-title center">Discover yourself</h2>
        <p className="muted center">Your feed uses these answers plus your Interested / Want to try / Not for me taps. It never locks you into a type: about 1 in 4 ideas is deliberately something different.</p>
        <PreferencesForm initial={await getPreferences(u.id)} />
        <SharingSettings initial={boardVis.visibility} available={boardVis.available} blocked={blocked} username={own.username} findable={findable} />
        <PhoneAlerts />
        <RemindersForm initial={reminders} available={available} emailReady={emailConfigured()} />
        <MessageSettings initial={await getMessageSettings(u.id)} />
        <GetAppPanel />
        <div className="panel">
          <h2>Make content?</h2>
          <p className="muted">Local creators and everyday people: see how your posts are doing (views, saves, plans) and which places you've featured.</p>
          <Link href="/studio" className="btn dark">Creator studio</Link>
        </div>
        <div className="panel">
          <h2>Run a business or club?</h2>
          <p className="muted">Claim your listing, post deals and clips, and see how many people view and save it. Free during the London pilot.</p>
          <Link href="/business" className="btn dark">Business dashboard</Link>
        </div>
        <div className="panel stack">
          <h2>Help shape Lively</h2>
          <p className="muted" style={{ margin: 0 }}>Three quick questions about the pilot. Answer any time things change.</p>
          <Link href="/feedback" className="btn dark">Give pilot feedback</Link>
        </div>
        <AccountActions />
        <p className="muted small center">Signed in as {u.email}</p>
        <p className="small center" style={{ display: "flex", flexWrap: "wrap", gap: "8px 16px", justifyContent: "center", fontWeight: 600 }}>
          <Link href="/privacy">Privacy Policy</Link>
          <Link href="/terms">Terms of Use</Link>
          <Link href="/guidelines">Community guidelines</Link>
          <Link href="/contact">Contact and complaints</Link>
        </p>
      </div>
    </main>
  );
}
