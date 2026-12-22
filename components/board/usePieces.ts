"use client";
// The plan pieces on the board you're looking at. Changes show straight away and save in order;
// if a friend changed the same piece first, the latest version comes back with a short message.
import { useRef, useState } from "react";
import { call } from "@/lib/client";
import type { Piece, PieceKind } from "@/lib/boardPieces";

export type PieceApi = ReturnType<typeof usePieces>;
type Patch = { data?: unknown; section?: string; shared?: boolean; position?: number };

export function usePieces(initial: Piece[], boardId: string | null) {
  const [pieces, setPieces] = useState(initial);
  const [error, setError] = useState("");
  const base = useRef(new Map(initial.map((p) => [p.id, p.updatedAt])));
  const waiting = useRef(new Map<string, Patch>());
  const busy = useRef(new Set<string>());

  async function reload() {
    const r = await call<{ pieces: Piece[] }>(`/api/board/blocks${boardId ? `?board=${boardId}` : ""}`, undefined, "GET").catch(() => null);
    if (!r) return;
    base.current = new Map(r.pieces.map((p) => [p.id, p.updatedAt]));
    setPieces(r.pieces);
  }
  async function flush(id: string) {
    if (busy.current.has(id)) return;
    busy.current.add(id);
    try {
      while (waiting.current.has(id)) {
        const p = waiting.current.get(id)!;
        waiting.current.delete(id);
        const saved = await call<Piece>(`/api/board/blocks/${id}`, { ...p, base: base.current.get(id) }, "PATCH");
        base.current.set(id, saved.updatedAt);
        // Take the saved (cleaned) version unless you've changed it again since.
        if (!waiting.current.has(id)) setPieces((xs) => xs.map((x) => (x.id === id ? saved : x)));
      }
    } catch (e) {
      waiting.current.delete(id);
      setError((e as Error).message);
      await reload();
    } finally {
      busy.current.delete(id);
    }
  }
  function change(id: string, patch: Patch) {
    setError("");
    setPieces((xs) => xs.map((x) => (x.id === id ? ({ ...x, ...patch } as Piece) : x)));
    waiting.current.set(id, { ...waiting.current.get(id), ...patch });
    void flush(id);
  }
  async function add(kind: PieceKind, section: string, data: unknown, shared = false): Promise<Piece> {
    const p = await call<Piece>("/api/board/blocks", { kind, section, data, boardId, shared });
    base.current.set(p.id, p.updatedAt);
    setPieces((xs) => [...xs, p]);
    return p;
  }
  async function remove(id: string) {
    setError("");
    try {
      await call(`/api/board/blocks/${id}`, undefined, "DELETE");
      setPieces((xs) => xs.filter((x) => x.id !== id));
    } catch (e) {
      setError((e as Error).message);
      await reload();
    }
  }
  return { pieces, error, clearError: () => setError(""), change, add, remove };
}
