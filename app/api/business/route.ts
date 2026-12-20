import { api, body } from "@/lib/session";
import { submitActivity, type SubmissionInput } from "@/lib/services";

export const POST = api(async (u, req) => submitActivity(u.id, await body<SubmissionInput>(req)));
