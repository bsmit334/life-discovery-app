import type { Metadata } from "next";
import Link from "next/link";
import Nav from "@/components/Nav";
import StoryRow from "@/components/StoryRow";
import SkillSearch from "@/components/skills/SkillSearch";
import { pageViewer } from "@/lib/session";
import { skillOptions } from "@/lib/skills";
import { skillCounts, skillTagsOn } from "@/lib/skillVideos";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Learn a skill · Lively", description: "Pick a skill, from bench press to guitar, and watch real people teach it." };

export default async function Page() {
  const { user: u, id } = await pageViewer();
  const [on, counts] = await Promise.all([skillTagsOn(), skillCounts(id)]);
  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <StoryRow current="/skills" />
      <div className="mid">
        <div className="row between skill-head">
          <h1>Learn a skill</h1>
          {on && u && <Link href="/new" className="btn sm">Share a video</Link>}
        </div>
        <p className="muted skill-lead">Pick a skill to see videos from people on Lively who do it.</p>
        <SkillSearch options={skillOptions()} counts={counts} />
      </div>
    </main>
  );
}
