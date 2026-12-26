"use client";
import { copyText } from "@/lib/share";
import { useState } from "react";

/** A message you can copy in one tap (for coffee-chat requests). */
export default function CopyText({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="ccopy">
      <p className="small">{text}</p>
      <button
        type="button"
        className="btn sm"
        onClick={async () => {
          // If copying is blocked, the text is on screen to copy by hand.
          if (!(await copyText(text))) return;
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
      >
        {copied ? "Copied" : "Copy message"}
      </button>
    </div>
  );
}
