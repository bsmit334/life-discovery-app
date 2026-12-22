import { api, body } from "@/lib/session";
import { addOwnGuide, myGuides } from "@/lib/ownGuides";

export const GET = api((u, req) => myGuides(u.id, new URL(req.url).searchParams.get("kind") === "program" ? "program" : "recipe"));
export const POST = api(async (u, req) => addOwnGuide(u.id, await body(req)));
