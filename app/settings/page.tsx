import Link from "next/link";
import Nav from "@/components/Nav";
import LearnedList from "@/components/LearnedList";
import PreferencesForm from "@/components/PreferencesForm";
import AccountActions from "@/components/AccountActions";
import { AccountPanel } from "@/components/AccountSwitcher";
import EditProfile from "@/components/EditProfile";
import { requirePageUser } from "@/lib/session";
import { getLearned, getPreferences, listBoard, listReflections } from "@/lib/services";
import { getOwnProfile } from "@/lib/social";
import { storageMode } from "@/lib/storage";
import RemindersForm from "@/components/RemindersForm";
import { getReminderSettings } from "@/lib/notifications";
import { emailConfigured } from "@/lib/email";
import PhoneAlerts from "@/components/PhoneAlerts";
import MessageSettings from "@/components/messages/MessageSettings";
import { getMessageSettings } from "@/lib/messages";
import SharingSettings from "@/components/SharingSettings";
import { boardAccess } from "@/lib/boards";
import { listBlocked } from "@/lib/blocks";
import { isFindable } from "@/lib/people";
import { GetAppPanel } from "@/components/InstallTip";
import CommunitySettings from "@/components/CommunitySettings";
import { helperLink } from "@/lib/helper";
import { getCommunity } from "@/lib/growth";

export const dynamic = "force-dynamic";

/** Shortcuts at the top, because the page is long. */
const SECTIONS = [["profile", "Profile"], ["interests", "Interests"], ["privacy", "Privacy"], ["alerts", "Alerts"], ["messages", "Messages"], ["school", "School"], ["work", "Creator and business"], ["account", "Account"]] as const;

export default async function Page() {
  const u = await requirePageUser({ next: "/settings" });
  const saved = (await listBoard(u.id)).length;
  const tried = (await listReflections(u.id)).length;
  const { available, ...reminders } = await getReminderSettings(u.id);
  const [boardVis, blocked, own, findable] = await Promise.all([boardAccess(u.id), listBlocked(u.id), getOwnProfile(u.id), isFindable(u.id)]);
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="narrow stack">
        <div className="row between">
          <h1 style={{ fontSize: 24, margin: 0 }}>Settings</h1>
          <span className="muted small">{saved} saved · {tried} tried</span>
        </div>
        <AccountPanel me={u} email={u.email} />
        <nav className="set-jump" aria-label="Settings sections">
          {SECTIONS.map(([id, label]) => <a key={id} href={`#${id}`} className="pill">{label}</a>)}
        </nav>
        <section id="profile" className="set-sec"><EditProfile initial={own} uploads={storageMode() !== "off"} /></section>
        <div className="row">
          <Link href="/board" className="btn">Life Board</Link>
          <Link href="/board?tab=journey" className="btn">Journey</Link>
          <Link href="/stories/settings" className="btn">Stories</Link>
          <Link href="/calendar" className="btn">Connect your calendar</Link>
          <Link href="/invite" className="btn">Invite friends</Link>
          {(await helperLink(u)) && <Link href="/helper" className="btn">Helper</Link>}
        </div>
        <section id="school" className="set-sec"><CommunitySettings initial={await getCommunity(u.id)} /></section>
        <h2 id="interests" className="section-title center set-sec">Your interests</h2>
        <p className="muted center">What you see first comes from these answers and from what you do: things you try, plan, save and skip. About 1 in 4 ideas is deliberately something different.</p>
        <PreferencesForm initial={await getPreferences(u.id)} />
        <LearnedList initial={await getLearned(u.id)} />
        <section id="privacy" className="set-sec"><SharingSettings boards={boardVis.boards.filter((b) => !b.album).map((b) => ({ id: b.id, name: b.name, visibility: b.visibility, people: b.people.length }))} available={boardVis.available} blocked={blocked} username={own.username} findable={findable} /></section>
        <section id="alerts" className="set-sec stack"><PhoneAlerts />
        <RemindersForm initial={reminders} available={available} emailReady={emailConfigured()} /></section>
        <section id="messages" className="set-sec"><MessageSettings initial={await getMessageSettings(u.id)} /></section>
        <GetAppPanel />
        <div className="panel set-sec" id="work">
          <h2>Make content?</h2>
          <p className="muted">Local creators and everyday people: see how your posts are doing (views, saves, plans) and which places you've featured.</p>
          <Link href="/studio" className="btn dark">Creator studio</Link>
        </div>
        <div className="panel">
          <h2>Run a business or club?</h2>
          <p className="muted">Claim your listing, post deals and clips, and see how many people view and save it. Free during the pilot.</p>
          <Link href="/business" className="btn dark">Business dashboard</Link>
        </div>
        <div className="panel stack">
          <h2>Help shape Lively</h2>
          <p className="muted" style={{ margin: 0 }}>Three quick questions about the pilot. Answer any time things change.</p>
          <Link href="/feedback" className="btn dark">Give pilot feedback</Link>
        </div>
        <section id="account" className="set-sec"><AccountActions /></section>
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
