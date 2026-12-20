"use client";
export async function call<T = any>(url: string, data?: unknown, method = "POST"): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: data ? { "content-type": "application/json" } : undefined,
    body: data ? JSON.stringify(data) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || "Something went wrong.");
  return json as T;
}
