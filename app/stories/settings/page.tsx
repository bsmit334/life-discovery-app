import Link from "next/link";
import Nav from "@/components/Nav";
import StorySettingsForm from "@/components/stories/StorySettingsForm";
import { requirePageUser } from "@/lib/session";
import { getStorySettings } from "@/lib/stories";

export const dynamic = "force-dynamic";

export default async function Page() {
  const u = await requirePageUser({ next: "/stories/settings" });
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="narrow stack">
        <div className="row between"><h1 style={{ fontSize: 24, margin: 0 }}>Story settings</h1><Link href="/stories/archive" className="btn sm">Story archive</Link></div>
        <StorySettingsForm initial={await getStorySettings(u.id)} />
      </div>
    </main>
  );
}
