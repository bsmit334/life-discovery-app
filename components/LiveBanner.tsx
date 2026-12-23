"use client";
import Link from "next/link";
import { useEffect } from "react";
import Icon from "./Icon";
import { nextBanner, unsay, useBanner, useSaid } from "./live";

const BANNER_MS = 6000;
const SAID_MS = 2600;

/** Slides in at the top when a message or any notification arrives while the app is open, plus short confirmations. On every page. */
export default function LiveBanner() {
  const item = useBanner();
  const said = useSaid();
  useEffect(() => {
    if (!item) return;
    const t = setTimeout(nextBanner, BANNER_MS);
    return () => clearTimeout(t);
  }, [item]);
  useEffect(() => {
    if (!said) return;
    const t = setTimeout(unsay, SAID_MS);
    return () => clearTimeout(t);
  }, [said]);
  return (
    <>
      <div role="status">
        {item && (
          <div className="live-banner" key={item.id}>
            <Link href={item.url} prefetch={false} onClick={nextBanner}>
              <span className="notif-icon"><Icon name={item.icon} size={20} /></span>
              <span className="live-words"><b>{item.title}</b>{item.body && <span className="ellipsis">{item.body}</span>}</span>
            </Link>
            <button type="button" className="icon-btn" onClick={nextBanner} aria-label="Close"><Icon name="x" size={16} /></button>
          </div>
        )}
      </div>
      <div role="status">{said && <div className="toast" key={said.key}>{said.text}</div>}</div>
    </>
  );
}
