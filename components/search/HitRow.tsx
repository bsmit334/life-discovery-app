import { smallPhoto } from "@/lib/photoSize";
import Link from "next/link";
import type { SearchHit } from "@/lib/searchKinds";
import Avatar from "../Avatar";
import Icon from "../Icon";

/** One thing a search found: a picture or icon, its name, and what it is. */
export default function HitRow({ hit, onGo, option }: { hit: SearchHit; onGo?: (hit: SearchHit) => void; /** Set in a list under a search box, where arrow keys move between results. */ option?: { id: string; on: boolean } }) {
  return (
    <Link prefetch={false} href={hit.href} className={`hit ${option?.on ? "on" : ""}`} onClick={() => onGo?.(hit)} {...(option && { id: option.id, role: "option", "aria-selected": option.on, tabIndex: -1 })}>
      {hit.person ? <Avatar p={hit.person} size={44} />
        : <span className="hit-pic"><Icon name={hit.icon} size={20} />{hit.image && <img src={smallPhoto(hit.image, 300)} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.hidden = true; }} />}</span>}
      <span className="hit-text">
        <b className="ellipsis">{hit.title}</b>
        <span className="muted small ellipsis">{hit.sub}</span>
      </span>
    </Link>
  );
}
