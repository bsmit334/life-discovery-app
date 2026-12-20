import { api } from "@/lib/session";
import { resetLearning } from "@/lib/services";

export const POST = api((u) => resetLearning(u.id));
