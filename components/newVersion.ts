// An app on the Home Screen can stay open for days, still running the version it was opened with. When a newer
// one is out it's loaded as the person comes back to the app, or else on their next tap on a tab. Nothing extra
// is asked of the server: the check for new messages also says which version is live.

/** Away at least this long. Hopping to another app to copy something shouldn't start the page again. */
const AWAY_MS = 30_000;
/** After this long back, they're already looking, so it waits for their next tap on a tab. */
const SOON_MS = 1_200;
/** Pages that are only for looking. A page where something is being made is never reloaded. */
const LOOKING = /^\/($|home$|board$|discover$|events$|food$|going$|saved$|notifications$|u\/|activity\/)/;
/** Something open that would be lost. "Who can see" and its preview have nothing in them to lose. */
const OPEN = '[role="dialog"]:not(.who):not(.who-preview), .modal-back:not(:has(.who, .who-preview)), .bc-port.locked';

export interface Moment { away: number; back: number; touched: boolean; typed: boolean; path: string; open: boolean; playing: boolean }
/** Whether the page can be loaded again this moment without anybody losing something or being interrupted. */
export const mayReload = (m: Moment) => m.away >= AWAY_MS && m.back <= SOON_MS && !m.touched && !m.typed && !m.open && !m.playing && LOOKING.test(m.path);

let left = 0, returned = 0, away = 0, touched = true, typedOn: string | null = null, newer = false;

const playing = () => [...document.querySelectorAll<HTMLMediaElement>("video, audio")].some((v) => !v.paused && !v.muted);
/** Whether the page they're opening should be loaded from scratch, so the new version comes in with it. */
export const loadInFull = () => newer && typedOn !== location.pathname && !playing();

/** The version the server says is live. */
export function sawVersion(live?: string) {
  const mine = document.documentElement.dataset.version;
  if (!live || !mine || live === mine) return;
  newer = true;
  if (!mayReload({
    away, back: Date.now() - returned, touched, typed: typedOn === location.pathname, path: location.pathname, open: !!document.querySelector(OPEN), playing: playing(),
  })) return;
  try {
    // Once for each version, so a page that somehow keeps the old one can't go round in circles.
    if (sessionStorage.getItem("lively:version") === live) return;
    sessionStorage.setItem("lively:version", live);
  } catch { return; }
  location.reload();
}

export function watchVersion() {
  const seen = () => {
    if (document.visibilityState === "hidden") { left = Date.now(); return; }
    returned = Date.now();
    away = left ? returned - left : 0;
    touched = false;
  };
  const touch = () => { touched = true; };
  const type = () => { typedOn = location.pathname; };
  // A tap on a tab leaves the page anyway, so that's when the new version comes in unnoticed.
  const tap = (e: MouseEvent) => {
    if (!loadInFull() || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as Element).closest?.<HTMLAnchorElement>("nav a[href]");
    if (!a || a.target || a.origin !== location.origin || a.pathname === location.pathname) return;
    e.preventDefault();
    e.stopPropagation();
    location.assign(a.href);
  };
  document.addEventListener("visibilitychange", seen, true);
  document.addEventListener("pointerdown", touch, true);
  document.addEventListener("input", type, true);
  document.addEventListener("click", tap, true);
  return () => {
    document.removeEventListener("visibilitychange", seen, true);
    document.removeEventListener("pointerdown", touch, true);
    document.removeEventListener("input", type, true);
    document.removeEventListener("click", tap, true);
  };
}
