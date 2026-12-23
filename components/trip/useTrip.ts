"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { call } from "@/lib/client";
import { applyOp, TripError, type Trip, type TripData, type TripOp } from "@/lib/tripPlan";

/** The trip on screen. Changes show straight away and are saved one after another in the order they were made. */
export function useTrip(initial: Trip, say: (m: string) => void) {
  const [trip, setTrip] = useState(initial);
  const shown = useRef(initial);
  const queue = useRef<TripOp[]>([]);
  const sending = useRef(false);
  const url = `/api/trips/${initial.id}`;
  const show = useCallback((t: Trip) => { shown.current = t; setTrip(t); }, []);

  /** The server's copy, with anything still waiting to be saved put back on top. */
  const take = useCallback((t: Trip) => {
    let data: TripData = t.data;
    for (const o of queue.current) { try { data = applyOp(data, o); } catch { /* its turn will say so */ } }
    show({ ...t, data });
  }, [show]);

  const refresh = useCallback(async () => {
    const r = await fetch(url).catch(() => null);
    if (r?.status === 404) return window.location.reload(); // taken off the trip, or it was deleted
    if (!r?.ok) return;
    const t = (await r.json()) as Trip;
    if (!sending.current && !queue.current.length && t.version > shown.current.version) show(t);
  }, [url, show]);

  const flush = useCallback(async () => {
    if (sending.current) return;
    sending.current = true;
    while (queue.current.length) {
      try {
        const t = await call<Trip>(url, queue.current[0]);
        queue.current.shift();
        take(t);
      } catch (e) {
        // That change didn't save. Say so, and show what is saved.
        queue.current = [];
        say(e instanceof TypeError ? "That didn't save. Check your connection and try again." : (e as Error).message);
        const r = await fetch(url).then((x) => (x.ok ? x.json() : null)).catch(() => null);
        if (r) take(r as Trip);
        break;
      }
    }
    sending.current = false;
    if (queue.current.length) void flush();
  }, [url, say, take]);

  const change = useCallback((o: TripOp): boolean => {
    try {
      show({ ...shown.current, data: applyOp(shown.current.data, o) });
    } catch (e) {
      say(e instanceof TripError ? e.message : "Something went wrong. Try that again.");
      return false;
    }
    queue.current.push(o);
    void flush();
    return true;
  }, [flush, say, show]);

  // Friends' changes come in when you look at the page again, and every so often while it's open.
  const together = trip.people.length > 1;
  useEffect(() => {
    const look = () => { if (document.visibilityState === "visible") void refresh(); };
    document.addEventListener("visibilitychange", look);
    const t = together ? setInterval(look, 20000) : undefined;
    return () => { document.removeEventListener("visibilitychange", look); clearInterval(t); };
  }, [refresh, together]);
  // Leaving with something unsaved: the browser asks first.
  useEffect(() => {
    const ask = (e: BeforeUnloadEvent) => { if (queue.current.length) e.preventDefault(); };
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, []);
  return { trip, change, take };
}
