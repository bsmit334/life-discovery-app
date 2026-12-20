"use client";
import { useState } from "react";
import { call } from "@/lib/client";
import type { FeedbackAction } from "@/lib/types";

export type Done = FeedbackAction | "saved";

export function useFeedback() {
  const [done, setDone] = useState<Record<string, Done>>({});
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState("");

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
      } else if (action === "want_to_try") flash("Saved to Want to try on your Life Board");
      else flash("Noted. More like this coming");
    } catch (e) {
      flash((e as Error).message);
    }
  }
  async function save(id: string) {
    await call("/api/board", { activityId: id, state: "curious" });
    setDone((d) => ({ ...d, [id]: "saved" }));
    flash("Saved to Curious on your Life Board");
  }
  const Toast = () => (toast ? <div className="toast" role="status">{toast}</div> : null);
  return { done, hidden, act, save, flash, Toast };
}
