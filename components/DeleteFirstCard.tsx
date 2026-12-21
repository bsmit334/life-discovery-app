"use client";
import { call } from "@/lib/client";

export default function DeleteFirstCard({ id }: { id: string }) {
  return (
    <p className="center small">
      <button className="linkish small" onClick={async () => { await call(`/api/firsts/${id}`, undefined, "DELETE"); window.location.href = "/board?tab=journey"; }}>
        Delete this card (only you see this)
      </button>
    </p>
  );
}
