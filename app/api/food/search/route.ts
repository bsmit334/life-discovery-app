import { api } from "@/lib/session";
import { searchFoods } from "@/lib/foods";

export const GET = api(async (_u, req) => ({ foods: searchFoods((new URL(req.url).searchParams.get("q") ?? "").slice(0, 80)) }));
