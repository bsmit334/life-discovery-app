"use client";
import { useEffect } from "react";
import { rememberRef } from "@/lib/refClient";

/** Remembers whose link brought a visitor here, so it counts as their invite if the visitor joins. */
export default function RefCapture({ code, source }: { code?: string | null; source?: string }) {
  useEffect(() => {
    const c = code ?? new URLSearchParams(window.location.search).get("ref");
    rememberRef(c, source);
  }, [code, source]);
  return null;
}
