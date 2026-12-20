"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import Icon from "./Icon";

const LINKS = [
  { href: "/home", label: "Home", icon: "home" },
  { href: "/discover", label: "Explore", icon: "search" },
  { href: "/reels", label: "Reels", icon: "reels" },
  { href: "/map", label: "Map", icon: "map" },
  { href: "/board", label: "Life Board", icon: "board" },
];
const DESKTOP_ONLY = [{ href: "/events", label: "What's on" }, { href: "/careers", label: "Careers" }, { href: "/journey", label: "Journey" }];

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

function Search() {
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  return (
    <form
      className="search"
      onSubmit={(e) => {
        e.preventDefault();
        router.push(q.trim() ? `/discover?q=${encodeURIComponent(q.trim())}` : "/discover");
      }}
    >
      <Icon name="search" size={18} />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search ideas or accounts" aria-label="Search" />
    </form>
  );
}

export default function Nav({ admin, name = "", immersive }: { admin?: boolean; name?: string; immersive?: boolean }) {
  const path = usePathname();
  const active = (h: string) => (path.startsWith(h) ? "active" : "");
  const onProfile = /^\/(u\/|profile|settings)/.test(path) ? "active" : "";
  return (
    <>
      <header className={`topbar ${immersive ? "hide-mobile" : ""}`}>
        <Link href="/home" className="logo" aria-label="Lively home">
          <img src="/brand/lively-mark.png" alt="" className="mark" />
          <img src="/brand/lively-logo.png" alt="" className="full" />
        </Link>
        <nav className="top-links">
          {[...LINKS, ...DESKTOP_ONLY].map((l) => <Link key={l.href} href={l.href} className={active(l.href)}>{l.label}</Link>)}
          {admin && <Link href="/admin" className={active("/admin")}>Admin</Link>}
        </nav>
        <Suspense fallback={<div className="search" />}><Search /></Suspense>
        <Link href="/friends" className={`icon-btn ${active("/friends")}`} aria-label="Friends and plans"><Icon name="people" size={24} /></Link>
        <Bell active={active("/notifications")} />
        <Link href="/profile" className="icon-btn" aria-label="Your profile"><span className="avatar">{name.slice(0, 1).toUpperCase() || "?"}</span></Link>
      </header>
      <nav className={`bottomnav ${immersive ? "dark" : ""}`}>
        {LINKS.map((l) => <Link key={l.href} href={l.href} className={active(l.href)} aria-label={l.label}><Icon name={l.icon} size={26} /></Link>)}
        {admin
          ? <Link href="/admin" className={active("/admin")} aria-label="Admin"><Icon name="tools" size={24} /></Link>
          : <Link href="/profile" className={onProfile} aria-label="Profile"><Icon name="user" size={26} /></Link>}
      </nav>
    </>
  );
}
