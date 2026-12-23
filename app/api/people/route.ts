import { api } from "@/lib/session";
import { searchPeople } from "@/lib/people";
import { limit } from "@/lib/rateLimit";

/** Find friends as you type. Limited so nobody can copy the member list with a script. */
export const GET = api(async (u, req) => {
  await limit("people", u.id, 300, 10, "That's a lot of searches. Wait a few minutes and try again.");
  return searchPeople(new URL(req.url).searchParams.get("q") ?? "", u.id);
});
