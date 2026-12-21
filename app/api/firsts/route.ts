import { api, body } from "@/lib/session";
import { createFirstCard, myFirstCards } from "@/lib/firsts";

export const GET = api((u) => myFirstCards(u.id));
export const POST = api(async (u, req) => createFirstCard(u.id, await body(req)));
