import type { Metadata } from "next";
import Link from "next/link";
import Nav from "@/components/Nav";
import { SiteFooter } from "@/components/LegalPage";
import { currentUser } from "@/lib/session";
import { CREATOR_PROGRAMS } from "@/lib/creatorEarn";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Lively for creators · Travel and food creators in London and Toronto",
  description: "One link for your bio with every spot you post about, booking links that pay you directly, and your numbers in one place. Free.",
  alternates: { canonical: "/creators" },
  openGraph: { title: "Lively for creators", description: "One link for your bio with every spot you post about, and booking links that pay you directly. Free.", url: "/creators" },
};

const FEATURES = [
  { t: "One link for your bio", d: "Your Lively page opens for everyone, signed in or not: your links as buttons, the spots you've posted, and your posts and reels." },
  { t: "Guides in your words", d: "Make a list or a day plan from Lively's real places: \"5 date nights under $40\". Lively fills in the address, hours, map and website; you add your take. Followers save the whole guide in one tap." },
  { t: "Posts made for you", d: "Turn any guide into a set of Stories, a carousel and a caption with hashtags in one tap, with your own photos where you added them and a QR code back to the guide." },
  { t: "Booking links that pay you", d: "Paste the Viator, GetYourGuide, Booking.com or Amazon.ca ID you already have. Your page and posts carry it, and the program pays you directly." },
  { t: "Numbers that matter", d: "Visits from your bio, taps on each link, views, and how many people saved your post to their Life Board, then planned or tried it." },
  { t: "Paid partnership labels", d: "Tick one box on a sponsored or gifted post and it's labelled, the way Canada's advertising rules expect." },
  { t: "Free, and yours", d: "No fee and no cut of your earnings. Totals only: you never see who viewed, and nobody sees your Life Board." },
];

/** Public page that explains what creators get, for travel and food creators deciding whether to join. */
export default async function Page() {
  const u = await currentUser();
  const start = u ? "/studio" : `/signup?next=${encodeURIComponent("/studio")}`;
  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <div className="narrow stack" style={{ maxWidth: 820 }}>
        <section className="creator-hero">
          <h1>Lively for travel and food creators</h1>
          <p>Your followers ask where that was, what it costs and how to book. Give them one link with every spot you post about, and earn when they book.</p>
          <div className="row">
            <Link href={start} className="btn white">{u ? "Open your Creator studio" : "Join as a creator"}</Link>
            <Link href="/u/lively.community" className="btn" style={{ background: "rgba(255,255,255,.15)", color: "#fff" }}>See a page</Link>
          </div>
        </section>

        <div className="creator-grid">
          {FEATURES.map((f) => (
            <div key={f.t} className="panel">
              <h2>{f.t}</h2>
              <p className="muted small">{f.d}</p>
            </div>
          ))}
        </div>

        <div className="panel stack">
          <h2>How you earn</h2>
          <ol className="guide-list">
            <li>Join the programs you want. Each one approves you and pays you itself.</li>
            <li>Paste your ID in the Creator studio once.</li>
            <li>Post about places as usual and tag where it was. Booking links under your posts and links on your page carry your ID.</li>
            <li>Lively counts the taps for you. Bookings and payouts show in each program's own dashboard.</li>
          </ol>
          <div className="row">
            {CREATOR_PROGRAMS.map((p) => <a key={p.id} className="chip" href={p.signup} target="_blank" rel="noopener noreferrer">{p.name}</a>)}
          </div>
          <p className="muted small" style={{ margin: 0 }}>Lively never adds its own referral ID to your links and takes no share. A short &quot;may earn&quot; note shows next to earning links, as Ad Standards and the Competition Bureau expect.</p>
        </div>

        <div className="panel stack">
          <h2>Getting set up takes five minutes</h2>
          <ol className="guide-list">
            <li>{u ? "Open the Creator studio" : "Sign up"} and switch to a Creator account.</li>
            <li>Add your links: Instagram, TikTok, YouTube, a guide you sell, a tip jar.</li>
            <li>Post a few places you've been, tagged.</li>
            <li>Copy your page link and put it in your bio.</li>
          </ol>
          <Link href={start} className="btn primary" style={{ alignSelf: "flex-start" }}>{u ? "Open your Creator studio" : "Join as a creator"}</Link>
        </div>
      </div>
      <SiteFooter />
    </main>
  );
}
