import { api, body } from "@/lib/session";
import { claimListing, claimableSearch } from "@/lib/business";
import { withProof } from "@/lib/claimProof";

export const GET = api(async (_u, req) => claimableSearch(new URL(req.url).searchParams.get("q") ?? ""));
export const POST = api(async (u, req) => (await withProof([await claimListing(u.id, await body(req))]))[0]);
