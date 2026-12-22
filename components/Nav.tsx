"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import Icon from "./Icon";
import CitySwitcher from "./CitySwitcher";
import TermsNotice from "./TermsNotice";

const LINKS = [
  { href: "/home", label: "Home", icon: "home" },
  { href: "/discover", label: "Explore", icon: "search" },
  { href: "/reels", label: "Reels", icon: "reels" },
  { href: "/map", label: "Map", icon: "map" },
  { href: "/board", label: "Life Board", icon: "board" },
];
/** Names that need to be shorter to fit under a bottom-bar icon. */
const SHORT: Record<string, string> = { "Life Board": "Board" };
// Signed-out visitors: the pages anyone can browse.
const GUEST_LINKS = [
  { href: "/discover", label: "Explore", icon: "search" },
  { href: "/events", label: "What's on", icon: "calendar" },
  { href: "/guide", label: "Guide", icon: "spark" },
];
// The sections (What's on, Food, Travel, Gym, Style, Careers, Guide) live in the circles at the top of
// Home and Explore, so phone and desktop share the same five links. Inside a section, Explore stays lit.
const SECTION_PATHS = ["/events", "/going", "/food", "/travel", "/gym", "/style", "/careers", "/hustles", "/guide"];

/** Bell with the number of unread notifications (plan invites, reminders, weekend picks). */
function Bell({ active }: { active: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    fetch("/api/notifications/count").then((r) => (r.ok ? r.json() : { count: 0 })).then((j) => live && setN(j.count || 0)).catch(() => {});
    return () => { live = false; };
  }, []);
  return (
    <Link href="/notifications" className={`icon-btn bell ${active}`} aria-label={n ? `Notifications, ${n} new` : "Notifications"}>
      <Icon name="bell" size={24} />
      {n > 0 && <span className="bell-count">{n > 9 ? "9+" : n}</span>}
    </Link>
  );
}

/** Messages, with the number of chats that have something new. */
function MessagesButton({ active }: { active: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    fetch("/api/messages/count").then((r) => (r.ok ? r.json() : { count: 0 })).then((j) => live && setN(j.count || 0)).catch(() => {});
    return () => { live = false; };
  }, []);
  return (
    <Link href="/messages" className={`icon-btn ${active}`} aria-label={n ? `Messages, ${n} new` : "Messages"} title="Messages">
      <Icon name="chat" size={24} />
      {n > 0 && <span className="bell-count">{n > 9 ? "9+" : n}</span>}
    </Link>
  );
}

export function SearchBox({ className = "search" }: { className?: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const inUrl = params.get("q") ?? "";
  const [q, setQ] = useState(inUrl);
  // "Clear" and the back button change the address: keep the box in step with it.
  useEffect(() => setQ(inUrl), [inUrl]);
  return (
    <form
      className={className}
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        router.push(q.trim() ? `/discover?q=${encodeURIComponent(q.trim())}` : "/discover");
      }}
    >
      <Icon name="search" size={18} />
      <input type="search" enterKeyHint="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search places, ideas, events" aria-label="Search places, ideas, events and accounts" />
    </form>
  );
}

export default function Nav({ admin, name = "", immersive, guest }: { admin?: boolean; name?: string; immersive?: boolean; guest?: boolean }) {
  const path = usePathname();
  const inSection = SECTION_PATHS.some((p) => path.startsWith(p));
  const active = (h: string) => (path === h || path.startsWith(`${h}/`) || (h === "/discover" && inSection && !guest) ? "active" : "");
  const onProfile = /^\/(u\/|profile|settings)/.test(path) ? "active" : "";
  return (
    <>
      <a href="#content" className="skip-link">Skip to content</a>
      <header className={`topbar ${immersive ? "hide-mobile" : ""}`}>
        <Link href="/home" className="logo" aria-label="Lively home">
          <img src="/brand/lively-mark.png" alt="" className="mark" />
          <img src="/brand/lively-logo.png" alt="" className="full" />
        </Link>
        <CitySwitcher />
        <nav className="top-links" aria-label="Main">
          {(guest ? GUEST_LINKS : LINKS).map((l) => <Link key={l.href} href={l.href} className={active(l.href)} aria-current={active(l.href) ? "page" : undefined}>{l.label}</Link>)}
          {admin && <Link href="/admin" className={active("/admin")}>Admin</Link>}
        </nav>
        <Suspense fallback={<div className="search" />}><SearchBox /></Suspense>
        {!guest && <Link href="/new" className={`icon-btn ${active("/new")}`} aria-label="Create a post or reel" title="Create"><Icon name="create" size={24} /></Link>}
        {!guest && <Link href="/feed" className={`icon-btn ${active("/feed") || active("/friends")}`} aria-label="Following, going out and friends" title="Following"><Icon name="people" size={24} /></Link>}
        {!guest && <MessagesButton active={active("/messages")} />}
        {!guest && <Bell active={active("/notifications")} />}
        {guest
          ? <div className="row" style={{ gap: 6, flexWrap: "nowrap" }}><Link href={`/login?next=${encodeURIComponent(path)}`} className="btn sm">Log in</Link><Link href={`/signup?next=${encodeURIComponent(path)}`} className="btn primary sm">Sign up</Link></div>
          : <Link href="/profile" className="icon-btn top-me" aria-label="Your profile"><span className="avatar">{name.slice(0, 1).toUpperCase() || "?"}</span></Link>}
      </header>
      <nav className={`bottomnav ${immersive ? "dark" : ""}`} aria-label="Main, bottom bar">
        {(guest ? GUEST_LINKS : LINKS).map((l) => <Link key={l.href} href={l.href} className={active(l.href)} aria-current={active(l.href) ? "page" : undefined}><Icon name={l.icon} size={24} /><span>{SHORT[l.label] ?? l.label}</span></Link>)}
        {guest
          ? <Link href={`/signup?next=${encodeURIComponent(path)}`} ><Icon name="user" size={24} /><span>Sign up</span></Link>
          : admin
          ? <Link href="/admin" className={active("/admin")}><Icon name="tools" size={24} /><span>Admin</span></Link>
          : <Link href="/profile" className={onProfile}><Icon name="user" size={24} /><span>You</span></Link>}
      </nav>
      {!guest && !admin && <TermsNotice />}
      <span id="content" tabIndex={-1} />
    </>
  );
}
