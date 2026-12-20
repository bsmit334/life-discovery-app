"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { call } from "@/lib/client";
import { useFeedback } from "./useFeedback";
import Icon from "./Icon";

export default function ActionBar({ activityId, onBoard }: { activityId: string; onBoard: boolean }) {
  const { done, act, flash, Toast } = useFeedback();
  const router = useRouter();
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState("");
  const d = done[activityId] ?? (onBoard ? "want_to_try" : undefined);

  return (
    <>
      <div className="action-bar">
        <button className={`btn ${d === "not_for_me" ? "done" : ""}`} onClick={async () => { await act(activityId, "not_for_me"); setTimeout(() => router.push("/discover"), 700); }}>Not for me</button>
        <button className={`btn ${d === "interested" ? "done" : ""}`} onClick={() => act(activityId, "interested")}><Icon name="heart" size={16} /> Interested</button>
        <button className={`btn ${d === "want_to_try" ? "dark" : "primary"}`} onClick={() => act(activityId, "want_to_try")}>{d === "want_to_try" ? "On your board ✓" : "Want to try"}</button>
      </div>
      <button className="btn sm" style={{ alignSelf: "flex-start", background: "transparent", color: "var(--muted)" }} onClick={() => setReporting(true)}><Icon name="flag" size={14} /> Report</button>
      {reporting && (
        <div className="modal-back" onClick={() => setReporting(false)}>
          <div className="modal stack" onClick={(e) => e.stopPropagation()}>
            <h2>Report this</h2>
            <p className="muted">Wrong details, unsafe, or shouldn't be here? Tell us briefly. A curator reviews every report.</p>
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="What's wrong?" />
            <div className="row">
              <button className="btn dark" onClick={async () => { await call("/api/report", { activityId, reason }); setReporting(false); flash("Thanks. We'll take a look"); }}>Send report</button>
              <button className="btn" onClick={() => setReporting(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
      <Toast />
    </>
  );
}
