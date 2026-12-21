"use client";
export async function call<T = any>(url: string, data?: unknown, method = "POST"): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: data ? { "content-type": "application/json" } : undefined,
    body: data ? JSON.stringify(data) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  // Signed-out visitors can browse; anything that saves or posts sends them to sign up, then back here.
  if (res.status === 401 && typeof window !== "undefined") {
    window.location.href = `/signup?next=${encodeURIComponent(window.location.pathname + window.location.search)}`;
    throw new Error("Sign up or log in to do that.");
  }
  if (!res.ok) throw new Error(json.error || "Something went wrong.");
  return json as T;
}

/** Upload a photo or video: ask the server for a one-time URL, then send the file straight there. */
export async function uploadFile(file: File, onProgress?: (pct: number) => void): Promise<{ path: string; kind: "image" | "video" }> {
  const t = await call<{ path: string; kind: "image" | "video"; uploadUrl: string; method: string }>("/api/uploads", { contentType: file.type, size: file.size });
  await new Promise<void>((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open(t.method, t.uploadUrl);
    x.setRequestHeader("content-type", file.type);
    x.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100));
    x.onload = () => (x.status >= 200 && x.status < 300 ? resolve() : reject(new Error("Upload failed. Try again.")));
    x.onerror = () => reject(new Error("Upload failed. Check your connection."));
    x.send(file);
  });
  return { path: t.path, kind: t.kind };
}

export function timeAgo(iso: string): string {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
