"use client";
import { useEffect, useState } from "react";
import { call } from "@/lib/client";
import { BLANK_MORE, draftOf, inputOf, type More, type MoreDraft } from "@/lib/moreKinds";
import MoreEditor, { useMoreOptions } from "./MoreEditor";

/** Add or change "See more" on a post that's already up. */
export default function EditMore({ postId, onClose, onSaved }: { postId: string; onClose: () => void; onSaved: (msg: string, teaser?: string) => void }) {
  const options = useMoreOptions();
  const [d, setD] = useState<MoreDraft | null>(null);
  const [had, setHad] = useState(false);
  const [busy, setBusy] = useState(false);
  const [up, setUp] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => {
    call<{ more: More | null }>(`/api/posts/${postId}/more`, undefined, "GET").then((r) => { setHad(!!r.more); setD(r.more ? draftOf(r.more) : BLANK_MORE); }, (e) => setErr((e as Error).message));
  }, [postId]);
  async function save(input: unknown) {
    setBusy(true); setErr("");
    try {
      const { teaser } = await call<{ teaser: string | null }>(`/api/posts/${postId}/more`, input, "PUT");
      onSaved(teaser ? "Saved. It's under See more" : "See more removed", teaser ?? undefined);
    } catch (e) { setErr((e as Error).message); setBusy(false); }
  }
  return (
    // A stray tap outside shouldn't lose what they typed.
    <div className="modal-back">
      <div className="modal stack more-edit" role="dialog" aria-label="Edit See more">
        <h2>See more</h2>
        <p className="muted small" style={{ margin: 0 }}>People tap See more on your post to open this.</p>
        {options && !options.on ? <p className="notice">See more isn&apos;t switched on yet. It needs a quick database update.</p>
          : d && options ? <MoreEditor value={d} onChange={(change) => setD((x) => x && change(x))} options={options} onBusy={setUp} /> : !err && <p className="muted small">Opening...</p>}
        {err && <p className="error" role="alert">{err}</p>}
        {d && options?.on && <button className="btn primary block" disabled={busy || up} onClick={() => save(inputOf(d))}>{busy ? "Saving..." : up ? "Uploading photo..." : "Save"}</button>}
        {had && <button className="btn block" disabled={busy} onClick={() => confirm("Remove everything under See more?") && save({})}>Remove See more</button>}
        <button className="btn block" onClick={onClose}>Cancel</button>
      </div>
    </div>
  );
}
