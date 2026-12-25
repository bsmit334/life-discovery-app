"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { CITIES, CITY_IDS, type CityId } from "@/lib/cities";
import Avatar from "./Avatar";
import Icon from "./Icon";
import CitySwitcher, { switchCity, useCity } from "./CitySwitcher";
import SearchBox from "./search/SearchBox";
import { useScrollBar } from "./useScrollBar";
import TermsNotice from "./TermsNotice";
import { forgetLive, useLiveCounts } from "./live";
import { AGAIN } from "./PullRefresh";
import { getReady, getTabsReady, useGoing } from "./going";

const LINKS = [
  { href: "/home", label: "Home", icon: "home" },
  { href: "/discover", label: "Explore", icon: "search" },
  { href: "/reels", label: "Reels", icon: "reels" },
  { href: "/map", label: "Map", icon: "map" },
  { href: "/board", label: "Life Board", icon: "board" },
];
// Phones: five icons in the floating bar, profile photo last. Map, Following and the city are in the menu under the Lively name.
const TABS = [
  { href: "/home", label: "Home", icon: "home" },
  { href: "/reels", label: "Reels", icon: "reels" },
  { href: "/board", label: "Life Board", icon: "board" },
  { href: "/discover", label: "Explore", icon: "search" },
];
// Signed-out visitors: the pages anyone can browse.
const GUEST_LINKS = [
  { href: "/discover", label: "Explore", icon: "search" },
  { href: "/events", label: "What's on", icon: "calendar" },
  { href: "/guide", label: "Guide", icon: "spark" },
];
// The sections (What's on, Food, Travel, Gym, Style, Careers, Guide) live in the circles at the top of
// Home and Explore, so phone and desktop share the same five links. Inside a section, Explore stays lit.
const SECTION_PATHS = ["/events", "/occasions", "/going", "/watch", "/music", "/food", "/travel", "/gym", "/leagues", "/style", "/careers", "/hustles", "/skills", "/guide", "/swipe"];

export interface NavBarProps { admin?: boolean; name?: string; username?: string; avatarUrl?: string; immersive?: boolean; guest?: boolean; /** Standing in while the next page loads: shows what we know, asks for nothing. */ waiting?: boolean }

// Every page draws its own bars. What they showed last is remembered here, so they stay
// put between pages instead of blinking off and on. Only ever set in the browser.
let last: NavBarProps | null = null;
export const lastNav = () => last;
/** Tapping the tab you're on goes back to the top, and from the top asks for a fresh feed (components/PullRefresh.tsx). */
const again = (e: React.MouseEvent) => { if (!window.dispatchEvent(new Event(AGAIN, { cancelable: true }))) e.preventDefault(); };
/** Round button with the number of new things on it (messages, notifications). */
function CountButton({ href, label, icon, n, active }: { href: string; label: string; icon: string; n: number; active: string }) {
  return (
    <Link prefetch={false} href={href} className={`icon-btn ${active}`} aria-label={n ? `${label}, ${n} new` : label} title={label}>
      <Icon name={icon} size={24} />
      {n > 0 && <span className="bell-count">{n > 9 ? "9+" : n}</span>}
    </Link>
  );
}

/** Phones: the Lively name opens a short menu with a search of the whole app, the city and the places that have no tab of their own. */
function LogoMenu({ guest, admin, onOpen }: { guest?: boolean; admin?: boolean; onOpen: (open: boolean) => void }) {
  const router = useRouter();
  const saved = useCity();
  const [picked, setPicked] = useState<CityId | null>(null);
  const city = picked ?? saved;
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => onOpen(open), [open, onOpen]);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); box.current?.querySelector("button")?.focus(); } };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", key); };
  }, [open]);
  async function pick(id: CityId) {
    setOpen(false);
    if (id === city) return;
    setPicked(id);
    await switchCity(id);
    router.refresh();
  }
  const links = [
    { href: "/swipe", label: "Swipe things to do", icon: "stack" },
    ...(guest ? [] : [{ href: "/people", label: "Find friends", icon: "adduser" }, { href: "/map", label: "Map", icon: "map" }, { href: "/saved", label: "Saved places", icon: "bookmark" }, { href: "/feed", label: "Following", icon: "people" }, { href: "/friends", label: "Friends and plans", icon: "calendar" }]),
    ...(admin ? [{ href: "/admin", label: "Admin", icon: "tools" }] : []),
  ];
  return (
    <div className="logo-menu" ref={box}>
      <button type="button" className="logo-btn" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`Lively menu. City: ${CITIES[city].name}`}>
        <img src="/brand/lively-logo.png" alt="" width={1365} height={398} />
        <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7 7 7-7" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {open && (
        <div className="logo-pop">
          <Suspense fallback={<div className="search" />}><SearchBox onGo={() => setOpen(false)} /></Suspense>
          {links.map((l) => <Link prefetch={false} key={l.href} href={l.href} onClick={() => setOpen(false)}>{l.label}<Icon name={l.icon} size={20} /></Link>)}
          <div className="logo-cities" role="group" aria-label="City">
            {CITY_IDS.map((id) => <button key={id} type="button" className={`pill ${id === city ? "on" : ""}`} aria-pressed={id === city} onClick={() => pick(id)}>{CITIES[id].name}</button>)}
          </div>
        </div>
      )}
    </div>
  );
}

export default function NavBar({ admin, name = "", username = "", avatarUrl, immersive, guest, waiting }: NavBarProps) {
  const path = usePathname();
  const look = useScrollBar();
  const [menuOpen, setMenuOpen] = useState(false);
  const reading = /^\/(messages|notifications)/.test(path);
  const { messages, alerts } = useLiveCounts(!guest && !waiting, reading);
  useEffect(() => {
    if (waiting) return;
    if (guest) forgetLive();
    last = { admin, name, username, avatarUrl, guest };
  }, [admin, name, username, avatarUrl, guest, waiting]);
  // The tab they tapped lights up right away, while its page is on the way.
  const lit = useGoing() ?? path;
  const router = useRouter();
  // The other tabs are fetched while they look at this one, and again when they come back to the app.
  useEffect(() => {
    if (waiting) return;
    const tabs = (guest ? GUEST_LINKS : TABS).map((t) => t.href);
    let stop = getTabsReady(router, tabs);
    const seen = () => { stop(); if (document.visibilityState === "visible") stop = getTabsReady(router, tabs); };
    document.addEventListener("visibilitychange", seen);
    return () => { stop(); document.removeEventListener("visibilitychange", seen); };
  }, [router, guest, waiting]);
  const at = (h: string) => lit === h || lit.startsWith(`${h}/`);
  const inSection = SECTION_PATHS.some((p) => lit.startsWith(p));
  const active = (h: string) => (at(h) || (h === "/discover" && inSection && !guest) ? "active" : "");
  // The map has no tab on phones, so Explore stays lit there.
  const tabActive = (h: string) => active(h) || (h === "/discover" && at("/map") ? "active" : "");
  const onProfile = /^\/(u\/|profile|settings)/.test(lit) ? "active" : "";
  // Straight there when we know the name: /profile only sends you on to it.
  const me = username ? `/u/${username}` : "/profile";
  const inChat = path.startsWith("/messages/");
  const create = <Link prefetch={false} href="/new" className={`icon-btn ${active("/new")}`} aria-label="Create a post or reel" title="Create"><Icon name="create" size={24} /></Link>;
  // Full-screen pages (Reels) have no top bar on phones, so the number sits on Home, where the bell is.
  const hidden = immersive ? messages + alerts : 0;
  const chats = <CountButton href="/messages" label="Messages" icon="chat" n={messages} active={active("/messages")} />;
  const bell = <CountButton href="/notifications" label="Notifications" icon="bell" n={alerts} active={active("/notifications")} />;
  const signIn = <div className="row" style={{ gap: 6, flexWrap: "nowrap" }}><Link prefetch={false} href={`/login?next=${encodeURIComponent(path)}`} className="btn sm">Log in</Link><Link prefetch={false} href={`/signup?next=${encodeURIComponent(path)}`} className="btn primary sm">Sign up</Link></div>;
  return (
    <>
      <a href="#content" className="skip-link">Skip to content</a>
      {/* Wide screens */}
      <header className="topbar">
        <Link prefetch={false} href="/home" className="logo" aria-label="Lively home">
          <img src="/brand/lively-mark.png" alt="" className="mark" />
          <img src="/brand/lively-logo.png" alt="" className="full" />
        </Link>
        <CitySwitcher />
        <nav className="top-links" aria-label="Main">
          {(guest ? GUEST_LINKS : LINKS).map((l) => <Link prefetch={false} key={l.href} href={l.href} onClick={path === l.href ? again : undefined} className={active(l.href)} aria-current={active(l.href) ? "page" : undefined}>{l.label}</Link>)}
          {admin && <Link prefetch={false} href="/admin" className={active("/admin")}>Admin</Link>}
        </nav>
        <Suspense fallback={<div className="search" />}><SearchBox /></Suspense>
        <Link prefetch={false} href="/discover" className="icon-btn search-go" aria-label="Search" title="Search"><Icon name="search" size={24} /></Link>
        {!guest && create}
        {!guest && <Link prefetch={false} href="/feed" className={`icon-btn ${active("/feed") || active("/friends") || active("/people")}`} aria-label="Friends: following, going out and find friends" title="Friends"><Icon name="people" size={24} /></Link>}
        {!guest && chats}
        {!guest && bell}
        {guest ? signIn : <Link prefetch={false} href={me} className="icon-btn" aria-label="Your profile"><Avatar p={{ name, username, avatarUrl }} /></Link>}
      </header>
      {/* Phones: slides away while scrolling down, floats back over the page when scrolling up. */}
      {!immersive && (
        <header className={`phonebar ${menuOpen && look === "away" ? "float" : look} ${guest ? "guest" : ""}`}>
          {!guest && <div className="phonebar-side"><Link prefetch={false} href="/new" className={`icon-btn ${active("/new")}`} aria-label="Create a post or reel"><Icon name="plus" size={26} /></Link></div>}
          <LogoMenu guest={guest} admin={admin} onOpen={setMenuOpen} />
          <div className="phonebar-side end">{guest ? signIn : <>{chats}{bell}</>}</div>
        </header>
      )}
      {!inChat && (
        <nav className={`bottomnav ${immersive ? "dark" : ""} ${guest ? "named" : ""}`} aria-label="Main, bottom bar">
          {guest
            ? <>
                {GUEST_LINKS.map((l) => <Link prefetch={false} key={l.href} href={l.href} className={active(l.href)} aria-current={active(l.href) ? "page" : undefined}><Icon name={l.icon} size={24} /><span>{l.label}</span></Link>)}
                <Link prefetch={false} href={`/signup?next=${encodeURIComponent(path)}`}><Icon name="user" size={24} /><span>Sign up</span></Link>
              </>
            : <>
                {TABS.map((l) => <Link prefetch={false} key={l.href} href={l.href} onPointerDown={() => getReady(router, l.href)} onClick={path === l.href ? again : undefined} className={tabActive(l.href)} aria-current={tabActive(l.href) ? "page" : undefined} aria-label={l.href === "/home" && hidden ? `Home, ${hidden} new` : l.label}><Icon name={l.icon} size={26} />{l.href === "/home" && hidden > 0 && <span className="bell-count">{hidden > 9 ? "9+" : hidden}</span>}</Link>)}
                <Link prefetch={false} href={me} className={onProfile} aria-current={onProfile ? "page" : undefined} aria-label="Your profile"><Avatar p={{ name, username, avatarUrl }} size={28} /></Link>
              </>}
        </nav>
      )}
      {!guest && !admin && !waiting && <TermsNotice />}
      <span id="content" tabIndex={-1} />
    </>
  );
}
