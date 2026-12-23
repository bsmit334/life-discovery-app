// The two buttons on an event that leave Lively: its own page, and directions.
import type { CityEvent } from "./cityEvents";

/** "Tickets" only where there are tickets left to get. */
export const linkLabel = (e: Pick<CityEvent, "priceText" | "title">) => (/\bfree\b|sold out/i.test(`${e.priceText} ${e.title}`) ? "More info" : "Tickets & info");

/** Directions to the address, or the venue when there's no address. None when the place isn't one spot yet. */
export function eventMapUrl(e: Pick<CityEvent, "venue" | "address">, cityFull: string): string | undefined {
  const place = e.address || e.venue;
  if (!place || /to be announced|venues across/i.test(place)) return undefined;
  // A day trip's address already names its own town.
  const where = /, ON\b/.test(place) ? place : `${place}, ${cityFull}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(where)}`;
}
