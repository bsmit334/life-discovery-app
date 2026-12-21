"use client";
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
          try {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          } catch {
            /* clipboard blocked: the text is on screen to copy by hand */
          }
        }}
      >
        {copied ? "Copied" : "Copy message"}
      </button>
    </div>
  );
}
