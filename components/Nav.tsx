"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import Icon from "./Icon";

const LINKS = [
  { href: "/home", label: "Home", icon: "home" },
  { href: "/discover", label: "Explore", icon: "search" },
  { href: "/board", label: "Life Board", icon: "board" },
  { href: "/journey", label: "Journey", icon: "journey" },
];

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
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search pottery, day trips, climbing…" aria-label="Search" />
    </form>
  );
}

export default function Nav({ admin, name = "" }: { admin?: boolean; name?: string }) {
  const path = usePathname();
  const active = (h: string) => (path.startsWith(h) ? "active" : "");
  return (
    <>
      <header className="topbar">
        <Link href="/home" className="logo" aria-label="Home">F</Link>
        <nav className="top-links">
          {LINKS.map((l) => <Link key={l.href} href={l.href} className={active(l.href)}>{l.label}</Link>)}
          {admin && <Link href="/admin" className={active("/admin")}>Admin</Link>}
        </nav>
        <Suspense fallback={<div className="search" />}><Search /></Suspense>
        <Link href="/profile" className="icon-btn" aria-label="Your profile"><span className="avatar">{name.slice(0, 1).toUpperCase() || "?"}</span></Link>
      </header>
      <nav className="bottomnav">
        {LINKS.map((l) => <Link key={l.href} href={l.href} className={active(l.href)} aria-label={l.label}><Icon name={l.icon} size={26} /></Link>)}
        {admin
          ? <Link href="/admin" className={active("/admin")} aria-label="Admin"><Icon name="tools" size={24} /></Link>
          : <Link href="/profile" className={active("/profile")} aria-label="Profile"><Icon name="user" size={26} /></Link>}
      </nav>
    </>
  );
}
