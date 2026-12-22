"use client";
// Your boards: the personal one (every save) and any others you've made, each private, for friends or public.
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Icon from "../Icon";
import { call } from "@/lib/client";

type Vis = "private" | "friends" | "public";
const IDEAS = ["2027 vision board", "Summer plans", "Date ideas", "With friends", "Glow up"];

export default function BoardSwitcher({ boards, current }: { boards: { id: string; name: string; visibility: Vis; ownerName?: string | null; editors?: number }[]; current: string | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const start = (v: Vis) => { setVis(v); setOpen(true); };
  const [name, setName] = useState("");
  const [vis, setVis] = useState<Vis>("private");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function create() {
    setBusy(true);
    setError("");
    try {
      const b = await call<{ id: string }>("/api/boards", { name, visibility: vis });
      router.push(`/board?b=${b.id}`);
      router.refresh();
      setOpen(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {boards.length === 0 && !current && (
        <div className="bshare-promo">
          <div>
            <b>Make a board to share</b>
            <span>Your personal board stays private. Make another board, like "Summer plans" or "Date ideas", invite friends to add to it with you, and choose who can see it.</span>
          </div>
          <div className="row" style={{ flexWrap: "nowrap" }}>
            <button className="btn primary" onClick={() => start("friends")}><Icon name="people" size={16} /> Shared board</button>
            <button className="btn" onClick={() => start("private")}>Private board</button>
          </div>
        </div>
      )}
      <nav className="bswitch" aria-label="Your boards">
        <Link href="/board" className={`bswitch-chip ${!current ? "on" : ""}`} aria-current={!current ? "page" : undefined}><Icon name="lock" size={12} /> Personal</Link>
        {boards.map((b) => (
          <Link key={b.id} href={`/board?b=${b.id}`} className={`bswitch-chip ${current === b.id ? "on" : ""}`} aria-current={current === b.id ? "page" : undefined}>
            <Icon name={b.ownerName || b.editors ? "people" : b.visibility === "private" ? "lock" : "people"} size={12} /> {b.ownerName ? `${b.ownerName.split(" ")[0]}'s ${b.name}` : b.name}
            {(b.ownerName || (b.editors ?? 0) > 0) && <span className="bswitch-together">Together</span>}
          </Link>
        ))}
        <button className="bswitch-chip add" onClick={() => setOpen(true)}><Icon name="plus" size={12} /> New board (private or shared)</button>
      </nav>
      {open && (
        <div className="modal-back" onClick={() => setOpen(false)}>
          <div className="modal stack" onClick={(e) => e.stopPropagation()}>
            <div className="row between" style={{ flexWrap: "nowrap" }}>
              <h2 style={{ margin: 0 }}>New board</h2>
              <button className="icon-btn" aria-label="Close" onClick={() => setOpen(false)}><Icon name="x" size={18} /></button>
            </div>
            <p className="muted small" style={{ margin: 0 }}>A separate board with its own look. Fill it from things you've saved, plus your own words and photos. You can invite friends to add to it with you.</p>
            <div className="field">
              <label htmlFor="nb-name">Name</label>
              <input id="nb-name" value={name} maxLength={60} placeholder="e.g. Summer 2027" onChange={(e) => setName(e.target.value)} />
              <div className="pills" style={{ marginTop: 6 }}>{IDEAS.map((t) => <button key={t} className="pill" onClick={() => setName(t)}>{t}</button>)}</div>
            </div>
            <div className="field">
              <label>Who can see it</label>
              <div className="pills">
                {(["private", "friends", "public"] as const).map((v) => (
                  <button key={v} className={`pill ${vis === v ? "on" : ""}`} aria-pressed={vis === v} onClick={() => setVis(v)}>{v === "private" ? "Only me" : v === "friends" ? "Friends" : "Everyone"}</button>
                ))}
              </div>
              <p className="muted small" style={{ margin: "6px 0 0" }}>
                {vis === "private" ? "Private. You can share it later." : vis === "friends" ? "People you follow who follow you back see it on your profile." : "Any member can see it on your profile."} Others only ever see photos, titles and your words.
              </p>
            </div>
            {error && <p className="error small">{error}</p>}
            <button className="btn primary block" disabled={!name.trim() || busy} onClick={create}>{busy ? "Creating..." : "Create board"}</button>
          </div>
        </div>
      )}
    </>
  );
}
