// A listing the way every page shows it: the database row plus every read-time fix, with the right photo.
// The photo stored in the row is the old one picked when the listing was added, so anything people see must
// come through here. The bare toActivity(row) is only for reading facts such as the title or category.
import { refineGuide } from "./guides";
import { refineIdea } from "./ideas";
import { refineLeague } from "./leagues";
import { refineListing } from "./listingText";
import { refinePlace } from "./placeInfo";
import { refineCost } from "./price";
import { toActivity } from "./repo";
import { sitePhotoMap, withSitePhoto } from "./sitephoto";
import type { Activity, Media } from "./types";

type Row = Record<string, unknown>;

export const present = (r: Row, photos: Map<string, string>): Activity => refineLeague(withSitePhoto(refineCost(refineGuide(refineIdea(refineListing(refinePlace(toActivity(r)))))), photos));

/** Ready to use on many rows: `const show = await listed(); rows.map(show)`. */
export async function listed(): Promise<(r: Row) => Activity> {
  const photos = await sitePhotoMap();
  return (r) => present(r, photos);
}

/** One picture for a small thumbnail: the real photo, never a map or a stand-in for a place. */
export const thumbOf = (m: Media): string | undefined => m.site?.image ?? (m.mapTile ? undefined : m.url);
