"use client";
import { useEffect, useRef, useState } from "react";
import { call } from "@/lib/client";
import type { PlanState } from "@/lib/careers/roadmap";

// Career roadmaps are saved to your account, so they follow you across devices and show on your
// Life Board. Plans made earlier on this device (before account saving existed) move to the
// account the first time you load them. If account saving isn't switched on yet, plans stay
// on this device as before.
export type Plan = PlanState & {
  started: string;
  /** A fitness plan you wrote yourself: its name and how far along you are (filled in by the server). */
  own?: { title: string; href: string; done: number; total: number; week: number; weeks: number; next: string | null };
};
const KEY = "careerPlans.v1";

function readLocal(): Record<string, Plan> {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "{}");
  } catch {
    return {};
  }
}

export function usePlans() {
  const [plans, setPlans] = useState<Record<string, Plan>>({});
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const remote = useRef(false);
  const latest = useRef(plans);
  latest.current = plans;

  useEffect(() => {
    let alive = true;
    (async () => {
      const local = readLocal();
      try {
        // Plain fetch: a signed-out visitor browsing careers keeps plans on this device
        // instead of being sent to sign up the moment the page opens.
        const res = await fetch("/api/career-plans");
        const r: { available?: boolean; plans: Record<string, Plan> } = res.ok ? await res.json() : { available: false, plans: {} };
        if (r.available) {
          remote.current = true;
          const merged = { ...r.plans };
          for (const [id, p] of Object.entries(local)) {
            if (merged[id]) continue;
            try {
              merged[id] = await call<Plan>(`/api/career-plans/${id}`, p, "PUT");
            } catch {
              /* unknown career or offline: leave it on the device */
            }
          }
          if (Object.keys(local).length) localStorage.removeItem(KEY);
          if (alive) setPlans(merged);
        } else if (alive) setPlans(local);
      } catch {
        if (alive) setPlans(local);
      }
      if (alive) setReady(true);
    })();
    const sync = (e: StorageEvent) => !remote.current && e.key === KEY && setPlans(readLocal());
    window.addEventListener("storage", sync);
    return () => {
      alive = false;
      window.removeEventListener("storage", sync);
    };
  }, []);

  async function put(id: string, p: Plan | null) {
    const next = { ...latest.current };
    if (p) next[id] = p;
    else delete next[id];
    setPlans(next);
    setError("");
    if (!remote.current) {
      localStorage.setItem(KEY, JSON.stringify(next));
      return;
    }
    try {
      if (p) await call(`/api/career-plans/${id}`, p, "PUT");
      else await call(`/api/career-plans/${id}`, undefined, "DELETE");
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const get = (id: string): Plan => latest.current[id] ?? { started: new Date().toISOString(), done: [], specialtyId: null, targetDate: null, notes: "" };

  return {
    plans,
    ready,
    error,
    synced: remote.current,
    start: (id: string, patch: Partial<Plan> = {}) => put(id, { ...get(id), ...patch }),
    update: (id: string, patch: Partial<Plan>) => put(id, { ...get(id), ...patch }),
    stop: (id: string) => put(id, null),
    toggle: (id: string, key: string) => {
      const p = get(id);
      put(id, { ...p, done: p.done.includes(key) ? p.done.filter((k) => k !== key) : [...p.done, key] });
    },
  };
}
