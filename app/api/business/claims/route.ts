import { api, body } from "@/lib/session";
import { claimListing, claimableSearch } from "@/lib/business";

export const GET = api(async (_u, req) => claimableSearch(new URL(req.url).searchParams.get("q") ?? ""));
export const POST = api(async (u, req) => claimListing(u.id, await body(req)));
