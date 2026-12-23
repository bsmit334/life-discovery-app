import { findForChat } from "@/lib/chatFind";
import { api } from "@/lib/session";

/** Places and upcoming events by name, for sending in a chat. */
export const GET = api(async (_u, req) => findForChat(new URL(req.url).searchParams.get("q") ?? ""));
