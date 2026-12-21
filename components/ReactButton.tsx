"use client";
import { useState } from "react";
import { call } from "@/lib/client";

const REACTIONS: [string, string][] = [["love", "Love this"], ["in", "I'm in"], ["jealous", "So jealous"], ["fun", "Have fun"]];

/** Word reactions on a friend's post, night out or board pick. The owner gets a notification; nobody sees counts. */
export default function ReactButton({ kind, id, initial, compact }: { kind: "post" | "going" | "board" | "story"; id: string; initial?: string; compact?: boolean }) {
  const [mine, setMine] = useState(initial);
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState("");
  async function pick(r: string) {
    const value = mine === r ? null : r;
    const before = mine;
    setMine(value ?? undefined);
    setOpen(false);
    try {
      await call("/api/reactions", { kind, id, reaction: value });
    } catch (e) {
      setMine(before);
      setErr((e as Error).message);
    }
  }
  const label = REACTIONS.find(([k]) => k === mine)?.[1];
  return (
    <span className="react-wrap">
      <button className={`react-btn ${mine ? "on" : ""} ${compact ? "compact" : ""}`} onClick={() => setOpen(!open)} aria-expanded={open}>{label ?? "React"}</button>
      {open && (
        <span className="react-menu">
          {REACTIONS.map(([k, l]) => <button key={k} className={mine === k ? "on" : ""} onClick={() => pick(k)}>{l}</button>)}
        </span>
      )}
      {err && <span className="small error">{err}</span>}
    </span>
  );
}
