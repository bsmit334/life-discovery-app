"use client";
import { useSyncExternalStore } from "react";

const never = () => () => {};
/** False on the server and for the first moment in the browser, while the page still has to match what the server sent. */
export const useInBrowser = () => useSyncExternalStore(never, () => true, () => false);

/**
 * A time as it is where the reader is. The server can't know that and runs on UTC, so it writes Ontario's time first.
 * Formatting a time straight in a page gave the server and the phone different words, and an evening showed as tomorrow.
 */
export default function When({ iso, show }: { iso: string; show: (iso: string, timeZone?: string) => string }) {
  return <>{show(iso, useInBrowser() ? undefined : "America/Toronto")}</>;
}
