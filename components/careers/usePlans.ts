"use client";
import { useEffect, useState } from "react";

// Career plans are kept on this device (localStorage), so no database change is needed.
// Shape: { [careerId]: { started: ISO date, done: string[] } }
export interface Plan {
  started: string;
  done: string[];
}
const KEY = "careerPlans.v1";

function read(): Record<string, Plan> {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "{}");
  } catch {
    return {};
  }
}

export function usePlans() {
  const [plans, setPlans] = useState<Record<string, Plan>>({});
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setPlans(read());
    setReady(true);
    const sync = (e: StorageEvent) => e.key === KEY && setPlans(read());
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  function save(next: Record<string, Plan>) {
    setPlans(next);
    localStorage.setItem(KEY, JSON.stringify(next));
  }
  return {
    plans,
    ready,
    start: (id: string) => save({ ...read(), [id]: read()[id] ?? { started: new Date().toISOString(), done: [] } }),
    stop: (id: string) => {
      const next = read();
      delete next[id];
      save(next);
    },
    toggle: (id: string, key: string) => {
      const all = read();
      const p = all[id] ?? { started: new Date().toISOString(), done: [] };
      const done = p.done.includes(key) ? p.done.filter((k) => k !== key) : [...p.done, key];
      save({ ...all, [id]: { ...p, done } });
    },
  };
}
