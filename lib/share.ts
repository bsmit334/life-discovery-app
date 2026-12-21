"use client";

/**
 * Share a link: the phone's share sheet when there is one, otherwise copy it.
 * Returns what happened so the button can always say so. Never fails silently:
 * if both the share sheet and the clipboard are blocked, the caller shows the link.
 */
export async function shareLink(url: string, title?: string, text?: string): Promise<"shared" | "copied" | "cancelled" | "failed"> {
  if (typeof navigator !== "undefined" && navigator.share) {
    try {
      await navigator.share({ url, title, text });
      return "shared";
    } catch (e) {
      if ((e as Error).name === "AbortError") return "cancelled";
      // Not allowed here (some desktop browsers): fall through to copying.
    }
  }
  return (await copyText(url)) ? "copied" : "failed";
}

/** Copy text, with an old-style fallback for browsers that block the clipboard API. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const el = document.createElement("textarea");
      el.value = text;
      el.setAttribute("readonly", "");
      el.style.position = "fixed";
      el.style.opacity = "0";
      document.body.appendChild(el);
      el.select();
      const ok = document.execCommand("copy");
      el.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

/** The message a Share button shows afterwards. */
export function shareMessage(result: Awaited<ReturnType<typeof shareLink>>, url: string): string {
  if (result === "copied") return "Link copied";
  if (result === "failed") return `Copy this link: ${url}`;
  return "";
}
