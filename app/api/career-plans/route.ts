import { api } from "@/lib/session";
import { listCareerPlans } from "@/lib/plans";

export const GET = api((u) => listCareerPlans(u.id));
