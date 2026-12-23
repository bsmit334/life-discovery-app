"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { call } from "@/lib/client";
import { useFeedback } from "./useFeedback";
import Icon from "./Icon";
import { chooseBoards } from "./SaveSheet";
import ShareButton from "./ShareButton";
import InviteFriends from "./invite/InviteFriends";
import SendTo from "./messages/SendTo";

/** Quiet text buttons under the details: tune the feed, or tell us something is wrong. */
export function MinorActions({ activityId }: { activityId: string }) {
  const { done, act, flash, Toast } = useFeedback();
  const router = useRouter();
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState("");
  const [sent, setSent] = useState(false);
  const d = done[activityId];
  return (
    <>
      <div className="minor-actions">
        <button className={d === "interested" ? "on" : ""} disabled={d === "interested"} onClick={() => act(activityId, "interested")}>
          {d === "interested" ? "We'll show more like this" : "More like this"}
        </button>
        <button onClick={async () => { await act(activityId, "not_for_me"); setTimeout(() => router.push("/discover"), 900); }}>Not for me</button>
        <button disabled={sent} onClick={() => setReporting(true)}><Icon name="flag" size={13} /> {sent ? "Reported" : "Report a problem"}</button>
      </div>
      {reporting && (
        <div className="modal-back" onClick={() => setReporting(false)}>
          <div className="modal stack" onClick={(e) => e.stopPropagation()}>
            <h2>Report a problem</h2>
            <p className="muted">Wrong details, a photo that doesn't match, unsafe, or shouldn't be here? Tell us briefly. A curator reviews every report.</p>
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="What's wrong?" />
            <div className="row">
              <button className="btn dark" onClick={async () => {
                try {
                  await call("/api/report", { activityId, reason });
                  setReporting(false);
                  setSent(true);
                  flash("Thanks. We'll take a look");
                } catch (e) {
                  flash((e as Error).message);
                }
              }}>Send report</button>
              <button className="btn" onClick={() => setReporting(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
      <Toast />
    </>
  );
}

/**
 * One tap puts the idea on the Life Board, the same as on the cards. "Choose boards" sits right beside it,
 * before anything is saved, for the other boards or a new one. Inviting friends and sending it are on the row below.
 * It sits right under the summary, so nobody scrolls to find it.
 * Every button says what happened, right where it was tapped.
 */
export default function ActionBar({ activityId, onBoard, guest, title }: { activityId: string; onBoard: boolean; guest?: boolean; title: string }) {
  const { done, act, flash, Toast } = useFeedback();
  const [sending, setSending] = useState(false);
  const d = done[activityId] ?? (onBoard ? "want_to_try" : undefined);
  const saved = d === "want_to_try";

  return (
    <>
      <div className="save-row">
        <button className={`btn save-main ${saved ? "dark" : "primary"}`} aria-pressed={saved} onClick={() => (saved ? chooseBoards({ activityId }) : act(activityId, "want_to_try"))}>
          <Icon name={saved ? "bookmarked" : "bookmark"} size={18} /> {saved ? "Saved" : "Save to Life Board"}
        </button>
        {!guest && <button className="btn save-pick" onClick={() => chooseBoards({ activityId })}>Choose boards</button>}
      </div>
      <div className="save-row more">
        <InviteFriends title={title} source={{ activityId }} guest={guest} auto />
        {guest
          ? <ShareButton kind="activity" id={activityId} title={title} text={`${title}. Want to try it with me?`} guest />
          : <button className="btn" onClick={() => setSending(true)} aria-label="Send to a friend"><Icon name="share" size={18} /> Send</button>}
      </div>
      {sending && <SendTo share={{ kind: "activity", id: activityId }} link={`/activity/${activityId}`} onClose={() => setSending(false)} onDone={flash} />}
      <Toast />
    </>
  );
}
