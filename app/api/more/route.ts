import { api } from "@/lib/session";
import { moreOptions } from "@/lib/postMore";

/** What the "See more" form can fill in: your page's products and your recipes. */
export const GET = api((u) => moreOptions(u.id));
