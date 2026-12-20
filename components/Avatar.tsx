import type { Profile } from "@/lib/types";

/** Round profile picture, or the first letter of the name when there's no photo. */
export default function Avatar({ p, size = 32, ring }: { p: Pick<Profile, "name" | "username" | "avatarUrl">; size?: number; ring?: boolean }) {
  const style = { width: size, height: size, fontSize: Math.round(size * 0.4) };
  return p.avatarUrl
    ? <img src={p.avatarUrl} alt="" className={`avatar img ${ring ? "ring" : ""}`} style={style} />
    : <span className={`avatar ${ring ? "ring" : ""}`} style={style}>{(p.name || p.username || "?").slice(0, 1).toUpperCase()}</span>;
}
