import Link from "next/link";

const TABS = [
  { id: "feed", href: "/feed", label: "Following" },
  { id: "going", href: "/going", label: "Going out" },
  { id: "friends", href: "/friends", label: "Friends" },
  { id: "people", href: "/people", label: "Find friends" },
] as const;

/** The row of tabs shared by the pages about other people. */
export default function FriendsTabs({ on }: { on: (typeof TABS)[number]["id"] }) {
  return (
    <nav className="seg friends-tabs" aria-label="Friends">
      {TABS.map((t) => <Link key={t.id} href={t.href} className={t.id === on ? "on" : ""} aria-current={t.id === on ? "page" : undefined}>{t.label}</Link>)}
    </nav>
  );
}
