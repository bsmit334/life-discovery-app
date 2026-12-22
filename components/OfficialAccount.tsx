import Link from "next/link";
import Avatar from "./Avatar";
import Icon from "./Icon";
import type { Profile } from "@/lib/types";

/** On a location page: the business's own verified account. */
export default function OfficialAccount({ p, posts }: { p: Profile; posts: number }) {
  return (
    <Link href={`/u/${p.username}`} className="official">
      <Avatar p={p} size={44} />
      <span className="official-main">
        <span className="official-label"><Icon name="check" size={14} /> Official account</span>
        <b className="ellipsis">{p.name}</b>
        <span className="muted small ellipsis">@{p.username}{posts > 0 ? ` · ${posts} ${posts === 1 ? "post" : "posts"}` : ""}</span>
      </span>
      <span className="btn sm">View</span>
    </Link>
  );
}
