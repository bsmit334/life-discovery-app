"use client";
import Link from "next/link";
import type { SkillVideo } from "@/lib/skillVideos";
import VideoTile from "./VideoTile";

/** Inside an opened exercise: members' videos of that move, and the way to its page. Drawn only once it's open, so a closed list loads no video. */
export default function MoveVideos({ skillId, name, videos = [], guest }: { skillId: string; name: string; videos?: SkillVideo[]; guest: boolean }) {
  return (
    <>
      {videos.length > 0 && (
        <div className="post-strip skill-strip">
          {videos.map((v) => <VideoTile key={v.post.id} v={v} href={guest ? `/p/${v.post.id}` : `/reels?skill=${skillId}&start=${v.post.id}`} />)}
        </div>
      )}
      <Link className="linkish small" href={`/skills/${skillId}`}>{videos.length ? `All ${name.toLowerCase()} videos` : "More about this move"}</Link>
    </>
  );
}
