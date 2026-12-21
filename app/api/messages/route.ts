import { api } from "@/lib/session";
import { inbox } from "@/lib/messages";

export const GET = api((u) => inbox(u.id));
