import { AppError } from "@/lib/errors";
import { genreMusic, newestReleases } from "@/lib/music";
import { genreOf } from "@/lib/musicKinds";
import { api } from "@/lib/session";

/** One genre's new and popular releases, or the newest from every artist we suggest. Anyone can look. */
export const GET = api(async (_u, req) => {
  const q = new URL(req.url).searchParams;
  const sorry = () => { throw new AppError(502, "We couldn't reach Apple Music just now. Try again in a minute."); };
  if (q.has("newest")) return newestReleases().catch(sorry);
  const g = genreOf(q.get("genre"));
  if (!g) throw new AppError(404, "We don't have that genre.");
  return genreMusic(g.id).catch(sorry);
}, { public: true });
