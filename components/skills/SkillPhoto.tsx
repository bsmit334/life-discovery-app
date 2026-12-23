import Link from "next/link";
import { skillHref } from "@/lib/skills";
import { skillPhoto } from "@/lib/skillPhotos";

/** "3 videos", for a skill members have filmed. */
export const videosText = (n?: number) => (n ? `${n} video${n === 1 ? "" : "s"}` : "");

/** A photo with a name on it. */
export function PhotoLink({ href, photo, name, note, className = "", eager }: { href: string; photo: string; name: string; note?: string; className?: string; eager?: boolean }) {
  return (
    <Link href={href} prefetch={false} className={`skill-pic ${className}`}>
      <img src={photo} alt="" loading={eager ? "eager" : "lazy"} />
      <span>{name}{note && <small>{note}</small>}</span>
    </Link>
  );
}

/** One skill as its photo. Only for skills that have one (hasSkillPhoto). */
export default function SkillPhoto({ skill, count, className, eager }: { skill: { id: string; name: string }; count?: number; className?: string; eager?: boolean }) {
  return <PhotoLink href={skillHref(skill.id)} photo={skillPhoto(skill.id, 600, className?.includes("tall") ? 1.4 : className?.includes("wide") ? 0.6 : 1)!} name={skill.name} note={videosText(count)} className={className} eager={eager} />;
}
