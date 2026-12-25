import { recipePicks } from "@/lib/bookServer";
import { api } from "@/lib/session";

/** Recipes you can put in a cookbook. */
export const GET = api((u) => recipePicks(u.id));
