import type { Category } from "@/lib/types";

export const capital = (s: string) => s && s[0].toUpperCase() + s.slice(1);

/** For places without a photo of their own. */
export const ICONS: Partial<Record<Category, string>> = { food: "store", movement: "trend", creative: "brush", learning: "note", community: "people", collecting: "archive", nightlife: "star", travel: "globe" };
