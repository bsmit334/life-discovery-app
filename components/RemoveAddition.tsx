"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { call } from "@/lib/client";

/** Take down something you added. Asks once, because its ratings go with it. */
export default function RemoveAddition({ id, title, next }: { id: string; title: string; next?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function remove() {
    if (!window.confirm(`Remove "${title}" from Lively? Its ratings go too, and this can't be undone.`)) return;
    setBusy(true);
    try {
      await call("/api/community", { id }, "DELETE");
      if (next) router.push(next);
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }
  return <>{err && <span className="error small">{err}</span>}<button type="button" className="linkish small" disabled={busy} onClick={remove}>{busy ? "Removing" : "Remove"}</button></>;
}
