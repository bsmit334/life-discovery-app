import { api } from "@/lib/session";
import { sendVerificationEmail } from "@/lib/trust";

export const POST = api(async (user) => ({ ok: true, result: await sendVerificationEmail(user.id) }));
