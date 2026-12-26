"use client";
// Who can see any of your boards, from anywhere: its name in the row of boards, your profile or Settings.
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Icon from "../Icon";
import RenameBoard from "./RenameBoard";
import WhoSees, { visIcon, visName, type Shown, type Vis } from "./WhoSees";
import { call } from "@/lib/client";
import type { BoardAccess, BoardPerson } from "@/lib/boards";

const CHANGED = "lively:board-changed";
/** `id` null is your Life Board. */
export interface BoardChange { id: string | null; visibility?: Vis; name?: string; editors?: BoardPerson[] }
/** Hears about a board changed from outside it, so an open board page doesn't show the old setting. */
export function useBoardChanged(hear: (c: BoardChange) => void) {
  useEffect(() => {
    const on = (e: Event) => hear((e as CustomEvent<BoardChange>).detail);
    window.addEventListener(CHANGED, on);
    return () => window.removeEventListener(CHANGED, on);
  });
}
const tell = (c: BoardChange) => window.dispatchEvent(new CustomEvent(CHANGED, { detail: c }));

export function BoardAccessSheet({ id, username, openLink = false, onClose }: { /** null: your Life Board. */ id: string | null; username: string; /** Offer to open the board too. */ openLink?: boolean; onClose: () => void }) {
  const router = useRouter();
  const [b, setB] = useState<BoardAccess | null>(null);
  const [error, setError] = useState("");
  const [naming, setNaming] = useState(false);
  useEffect(() => {
    call<{ boards: BoardAccess[] }>("/api/boards/access", undefined, "GET").then((r) => {
      const found = r.boards.find((x) => x.id === id);
      if (found) setB(found); else setError("That board isn't here any more.");
    }, (e) => setError((e as Error).message));
  }, [id]);
  async function save(v: Vis, alone: boolean, shown: Shown) {
    if (id) {
      const now = await call<{ editors: BoardPerson[] }>(`/api/boards/${id}`, { visibility: v, alone, plans: shown.plans, pics: shown.pics }, "PATCH");
      tell({ id, visibility: v, editors: now.editors });
    } else {
      await call("/api/me/board-visibility", { visibility: v, ...shown });
      tell({ id, visibility: v });
    }
    router.refresh();
  }
  async function rename(name: string) {
    if (id) await call(`/api/boards/${id}`, { name }, "PATCH");
    else await call("/api/board/style", { title: name }, "PUT");
    setB((x) => x && { ...x, name: name || "Life Board" });
    tell({ id, name });
    router.refresh();
  }
  if (!b) {
    return (
      <div className="modal-back" onClick={onClose}>
        <div className="modal stack" role="dialog" aria-modal="true" aria-label="Who can see this board" onClick={(e) => e.stopPropagation()}>
          <div className="row between" style={{ flexWrap: "nowrap" }}><h2 style={{ margin: 0 }}>Who can see it</h2><button className="icon-btn" aria-label="Close" onClick={onClose}><Icon name="x" size={18} /></button></div>
          <p className={error ? "error small" : "muted"} role="status" style={{ margin: 0 }}>{error || "Loading..."}</p>
        </div>
      </div>
    );
  }
  if (naming) return <RenameBoard name={id ? b.name : b.name === "Life Board" ? "" : b.name} usual={id ? undefined : "Life Board"} what={b.album ? "album" : "board"} max={60} onSave={rename} onClose={() => setNaming(false)} />;
  const href = id ? `/board?b=${id}` : "/board";
  return (
    <WhoSees board={id ? { id, name: b.name, visibility: b.visibility, editors: b.people } : null} main={b.visibility} saves={id ? b.saves : Math.min(b.saves, 120)} username={username} album={b.album}
      shown={{ look: b.look, plans: b.plans, pics: b.pics }} plansOn={b.plansOn} photosOn={b.album ? 0 : b.photos}
      onSave={save} onInvite={() => router.push(`${href}&invite=1`)} onClose={onClose}
      actions={<>
        {openLink && <Link className="btn sm" href={href} onClick={onClose}><Icon name="board" size={14} /> Open board</Link>}
        <button className="btn sm" onClick={() => setNaming(true)}><Icon name="edit" size={14} /> Rename</button>
      </>} />
  );
}

/** Your boards in a list, each with who can see it. */
export function BoardAccessList({ boards, username }: { boards: { id: string | null; name: string; visibility: Vis; people?: number }[]; username: string }) {
  const [open, setOpen] = useState<string | null | undefined>(undefined);
  const [changed, setChanged] = useState<Record<string, BoardChange>>({});
  useBoardChanged((c) => setChanged((x) => ({ ...x, [c.id ?? ""]: { ...x[c.id ?? ""], ...c } })));
  return (
    <>
      <div className="shared-pick">
        {boards.map((b) => {
          const now = { ...b, ...changed[b.id ?? ""] }, people = now.editors?.length ?? b.people ?? 0;
          return (
            <button key={b.id ?? "main"} onClick={() => setOpen(b.id)}>
              <Icon name={visIcon(now.visibility ?? b.visibility, people)} size={20} />
              <span><b className="ellipsis">{now.name || b.name}</b><small>{visName(now.visibility ?? b.visibility, people)}</small></span>
              <Icon name="right" size={16} />
            </button>
          );
        })}
      </div>
      {open !== undefined && <BoardAccessSheet id={open} username={username} onClose={() => setOpen(undefined)} />}
    </>
  );
}
