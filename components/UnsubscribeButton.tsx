"use client";
import { useState } from "react";
import { call } from "@/lib/client";

export default function UnsubscribeButton({ u, s }: { u: string; s: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [err, setErr] = useState("");
  async function stop() {
    setState("busy");
    setErr("");
    try {
      await call(`/api/unsubscribe?u=${encodeURIComponent(u)}&s=${encodeURIComponent(s)}`);
      setState("done");
    } catch (e) {
      setErr((e as Error).message);
      setState("idle");
    }
  }
  if (state === "done") return <p role="status"><b>Done. You won&apos;t get any more reminder emails.</b></p>;
  return (
    <>
      <button className="btn primary" disabled={state === "busy"} onClick={stop}>{state === "busy" ? "Stopping…" : "Stop these emails"}</button>
      {err && <p className="error">{err}</p>}
    </>
  );
}
