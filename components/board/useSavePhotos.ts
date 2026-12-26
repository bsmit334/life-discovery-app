"use client";
// Getting photos off Lively and onto the device. An iPhone only puts a picture in Photos from its own share
// menu, so there the photos go through that. Android and computers download them.
import { useEffect, useRef, useState } from "react";
import { cityToday } from "@/lib/dates";
import { fileName, zip, type SavePhoto } from "@/lib/savePhotos";

/** How many an iPhone is handed at once. More than this can run it out of memory. */
export const AT_ONCE = 25;
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const isPhone = () => isIOS() || /Android/i.test(navigator.userAgent);
const many = (n: number) => (n === 1 ? "1 photo" : `${n} photos`);

async function load(p: SavePhoto): Promise<Blob> {
  const get = async (cache: RequestCache) => {
    const r = await fetch(p.url, { cache, referrerPolicy: "no-referrer" });
    if (!r.ok) throw new Error();
    const b = await r.blob();
    if (!b.type.startsWith("image/")) throw new Error();
    return b;
  };
  // A copy the browser kept from showing the photo can refuse to be read, so the second try asks for a new one.
  return get("default").catch(() => get("reload"));
}
function download(b: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(b);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
}

export function useSavePhotos() {
  const [at, setAt] = useState<{ n: number; of: number } | null>(null);
  /** Loaded, and waiting for one more tap: an iPhone only opens its menu straight from one. */
  const [ready, setReady] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const held = useRef<{ key: string; files: File[]; failed: SavePhoto[] } | null>(null);
  const gone = useRef(false);
  useEffect(() => { gone.current = false; return () => { gone.current = true; }; }, []);
  const keyOf = (ps: SavePhoto[]) => ps.map((p) => p.id).join();
  function reset() { held.current = null; setReady(false); setNote(""); setError(""); }

  /** Gives back the photos still to save: any that didn't load, and on an iPhone the ones past the first 25. Null when nothing was saved. */
  async function save(all: SavePhoto[], title: string): Promise<SavePhoto[] | null> {
    if (at || !all.length) return null;
    const ios = isIOS() && !!navigator.canShare, now = ios ? all.slice(0, AT_ONCE) : all, rest = all.slice(now.length), key = keyOf(now);
    setNote("");
    setError("");
    if (held.current?.key !== key) {
      setReady(false);
      const blobs: (Blob | null)[] = now.map(() => null);
      let next = 0, done = 0;
      setAt({ n: 0, of: now.length });
      await Promise.all(Array.from({ length: Math.min(4, now.length) }, async () => {
        while (next < now.length && !gone.current) {
          const k = next++;
          blobs[k] = await load(now[k]).catch(() => null);
          if (!gone.current) setAt({ n: ++done, of: now.length });
        }
      }));
      if (gone.current) return null;
      setAt(null);
      const used = new Set<string>();
      held.current = { key, failed: now.filter((_, k) => !blobs[k]), files: blobs.flatMap((b, k) => (b ? [new File([b], fileName(now[k], b.type, used), { type: b.type })] : [])) };
    }
    const { files, failed } = held.current!;
    if (!files.length) {
      held.current = null;
      setError(`${now.length === 1 ? "That photo" : "Those photos"} didn't load. Check your connection and try again.`);
      return null;
    }
    if (ios && navigator.canShare({ files })) {
      try { await navigator.share({ files }); }
      catch (e) {
        // Closing the menu isn't a problem. Being too late for the tap just needs another one.
        if ((e as Error).name === "NotAllowedError") setReady(true);
        else if ((e as Error).name !== "AbortError") setError("Your phone couldn't open its save menu. Try again.");
        return null;
      }
      setNote("Done. If you picked Save Image, look in your Photos app.");
    } else if (files.length > 1 && !isPhone()) {
      const parts = zip(await Promise.all(files.map(async (f) => ({ name: f.name, data: new Uint8Array(await f.arrayBuffer()) }))), cityToday());
      download(new Blob(parts, { type: "application/zip" }), fileName({ name: title }, "", new Set()).replace(/\.jpg$/, ".zip"));
      setNote(`${many(files.length)} saved in one zip file. Look in your downloads.`);
    } else {
      for (const f of files) {
        download(f, f.name);
        // Browsers drop downloads that start on top of each other.
        if (files.length > 1) await new Promise((r) => setTimeout(r, 350));
      }
      setNote(`${files.length === 1 ? "Photo" : many(files.length)} saved. Look in your downloads${isPhone() ? " or gallery" : ""}.`);
    }
    held.current = null;
    setReady(false);
    if (failed.length) setError(`${many(failed.length)} didn't load. Try ${failed.length === 1 ? "it" : "them"} again.`);
    return [...failed, ...rest];
  }
  return { at, ready, note, error, save, reset };
}
