import { api } from "@/lib/session";
import { adminAnalytics } from "@/lib/analytics";

export const GET = api(async (u, req) => adminAnalytics(u.id, Number(new URL(req.url).searchParams.get("days")) || 28));
