import { api } from "@/lib/session";
import { listCareerPlans } from "@/lib/plans";

// Signed-out visitors can browse careers: their plans stay on the device until they sign up.
export const GET = api((u) => (u ? listCareerPlans(u.id) : { available: false, plans: {} }), { public: true });
