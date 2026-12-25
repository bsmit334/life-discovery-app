"use client";
import "./page-loading.css";
import NavBar, { lastNav } from "./NavBar";

type Shape = "home" | "grid" | "detail" | "list" | "map" | "reels";
const shapeOf = (path: string): Shape =>
  path === "/home" ? "home" : path.startsWith("/reels") ? "reels" : path.startsWith("/map") ? "map" : /^\/(messages|notifications|settings|friends)/.test(path) ? "list" : /^\/(activity|events|careers|hustles)\/./.test(path) ? "detail" : "grid";

/**
 * Covers the page when the next one is slow to come: the same bars with the new tab lit, and grey shapes where things
 * will be. Drawn by components/PageChrome.tsx, not by Next's loading.tsx files: those hold a finished page back for a
 * third of a second once they've been shown, and they were shown on every tap.
 */
export default function PageLoading({ path }: { path: string }) {
  const shape = shapeOf(path);
  const bars = lastNav(); // empty on a first visit: we don't know yet who's looking
  const dark = shape === "reels";
  return (
    <div className={`next-page ${dark ? "reels-page" : shape === "map" ? "" : shape === "home" ? "page home-page" : "page"}`} aria-busy="true">
      {bars && <NavBar {...bars} immersive={dark} waiting />}
      <span className="sr-only" role="status">Loading</span>
      {shape === "map" && <div className="map-page"><div className="map-canvas" /></div>}
      {shape === "reels" && <div className="skel-reel"><i /><i /></div>}
      {shape === "home" && <div className="skel skel-home"><span><i /><i /><i /><i /><i /></span><i /></div>}
      {shape === "list" && <div className="skel skel-list">{Array.from({ length: 8 }, (_, i) => <div key={i}><i /><span><i /><i /></span></div>)}</div>}
      {shape === "detail" && <div className="skel skel-detail"><i /><i /><i /><i /></div>}
      {shape === "grid" && <div className="skel skel-grid">{Array.from({ length: 8 }, (_, i) => <i key={i} />)}</div>}
    </div>
  );
}
