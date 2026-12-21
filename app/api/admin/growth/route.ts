import { api } from "@/lib/session";
import { growthDashboard } from "@/lib/growth";

export const GET = api(async (u, req) => {
  const weeks = Math.min(26, Math.max(4, Number(new URL(req.url).searchParams.get("weeks")) || 8));
  return growthDashboard(u.id, weeks);
});
