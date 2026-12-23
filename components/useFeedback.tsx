"use client";
import { useState } from "react";
import { call } from "@/lib/client";
import { announceSaved, useSaveChanged } from "./SaveSheet";
import type { FeedbackAction } from "@/lib/types";

export function useFeedback() {
  const [done, setDone] = useState<Record<string, FeedbackAction>>({});
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState("");
  useSaveChanged((t, saved) => {
    if (t.activityId) setDone(({ [t.activityId!]: was, ...rest }) => (saved ? { ...rest, [t.activityId!]: "want_to_try" } : was === "interested" ? { ...rest, [t.activityId!]: was } : rest));
  });

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 2000);
  }
  async function act(id: string, action: FeedbackAction) {
    try {
      await call("/api/feedback", { activityId: id, action });
      setDone((d) => ({ ...d, [id]: action }));
      if (action === "not_for_me") {
        setHidden((h) => new Set(h).add(id));
        flash("Got it. We'll show less like this");
      } else if (action === "want_to_try") announceSaved({ activityId: id });
      else flash("Noted. More like this coming");
    } catch (e) {
      flash((e as Error).message);
    }
  }
  const Toast = () => (toast ? <div className="toast" role="status">{toast}</div> : null);
  return { done, hidden, act, flash, Toast };
}
