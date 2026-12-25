import Link from "next/link";
import { unsplash } from "@/lib/photos";

export const metadata = { title: "Page not found · Lively" };

const WAYS = [
  { href: "/discover", label: "Explore ideas", photo: "1465310477141-6fb93167a273" },
  { href: "/events", label: "What's on", photo: "1501281668745-f7f57925c3b4" },
  { href: "/food", label: "Food", photo: "1517248135467-4c7edcad34c4" },
];

export default function NotFound() {
  return (
    <main className="lost">
      <Link href="/" aria-label="Lively home"><img src="/brand/lively-logo.png" alt="Lively" className="lost-logo" /></Link>
      <h1>This page wandered off</h1>
      <p className="muted">It may have been removed, or the link has a typo. Here are some better places to be.</p>
      <div className="lost-ways">
        {WAYS.map((w) => (
          <Link key={w.href} href={w.href} className="lost-way"><img src={unsplash(w.photo, 400, 1.25)} alt="" loading="lazy" /><b>{w.label}</b></Link>
        ))}
      </div>
      <Link href="/home" className="btn primary">Go to Home</Link>
    </main>
  );
}
