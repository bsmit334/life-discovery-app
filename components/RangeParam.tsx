"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Unit } from "@/lib/ownRange";
import RangePick from "./RangePick";

/** A range kept in the page's address, for lists the server filters. The back button and shared links keep it. */
export default function RangeParam({ name, ...pick }: { name: string; label: string; unit: Unit; presets: readonly { v: string; l: string }[]; own?: string; small?: boolean }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const [v, setV] = useState(sp.get(name) ?? "");
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(wait.current), []);
  const change = (next: string, typed: boolean) => {
    setV(next);
    clearTimeout(wait.current);
    // While someone types, wait for them to finish the number.
    wait.current = setTimeout(() => {
      const u = new URLSearchParams(window.location.search);
      if (next) u.set(name, next);
      else u.delete(name);
      router.replace(`${path}${u.size ? `?${u}` : ""}`, { scroll: false });
    }, typed ? 500 : 0);
  };
  return <RangePick {...pick} value={v} onChange={(next, range) => change(next, !!range)} />;
}
